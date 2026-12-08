import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isHttpError, isRedirect } from '@sveltejs/kit';
import type { User } from '$lib/db/entities/user';
import { SCOPE_NAMES } from '$lib/api/scopes';
import { authorizationRequest, exchangeCode, issueCode, provesChallenge } from './authorization';
import { OAuthError } from './endpoint';

const user = { id: 1 } as User;
let activeUser: User | null = user;
const issued: unknown[] = [];

vi.mock('../../users', () => ({ findActiveUser: async () => activeUser }));
vi.mock('../apiTokens', () => ({ issueToken: async (_: User, token: unknown) => { issued.push(token); return 'bronto_secret'; } }));

const verifier = 'a-verifier-that-is-long-enough-to-be-accepted-by-pkce';
const challenge = createHash('sha256').update(verifier).digest('base64url');
const redirectUri = 'http://127.0.0.1:4567/callback';

const query = (fields: Record<string, string> = {}) => new URLSearchParams({
    response_type: 'code', client_id: 'backline', redirect_uri: redirectUri, code_challenge: challenge, code_challenge_method: 'S256',
    state: 'xyz', ...fields,
});

/** Where the request goes back to the app, if it does */
async function answerOf(params: URLSearchParams): Promise<URL | number> {
    try {
        await authorizationRequest(params);
        return 200;
    } catch (e) {
        if (isRedirect(e)) return new URL(e.location);
        if (isHttpError(e)) return e.status;
        throw e;
    }
}

const tokenRequest = (code: string, fields: Record<string, string> = {}) =>
    ({ grant_type: 'authorization_code', code, client_id: 'backline', redirect_uri: redirectUri, code_verifier: verifier, ...fields });

const grantError = (promise: Promise<unknown>) => promise.then(() => null, e => e instanceof OAuthError ? e.code : e);

beforeEach(() => {
    activeUser = user;
    issued.length = 0;
});

describe('PKCE', () => {
    it("checks the verifier against the challenge, S256's", () => {
        // RFC 7636, appendix B
        expect(provesChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk', 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM')).toBe(true);
        expect(provesChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXl', 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM')).toBe(false);
    });
});

describe('authorization requests', () => {
    it('ask the scopes named, else all of them', async () => {
        expect((await authorizationRequest(query({ scope: 'live.read songbook.read' }))).scopes).toEqual(['songbook.read', 'live.read']);
        expect((await authorizationRequest(query())).scopes).toEqual(SCOPE_NAMES);
    });

    it('go back to the app when wrong, but for a client or redirect in doubt', async () => {
        const plain = await answerOf(query({ code_challenge_method: 'plain' }));
        expect(plain instanceof URL && [plain.searchParams.get('error'), plain.searchParams.get('state')]).toEqual(['invalid_request', 'xyz']);
        const scope = await answerOf(query({ scope: 'herd.admin' }));
        expect(scope instanceof URL && scope.searchParams.get('error')).toBe('invalid_scope');
        expect(await answerOf(query({ redirect_uri: 'https://elsewhere.example/' }))).toBe(400);
        expect(await answerOf(query({ client_id: '' }))).toBe(400);
    });
});

describe('code exchange', () => {
    const consented = async () => issueCode(user, await authorizationRequest(query({ scope: 'songbook.read' })));

    it("gives the app's token for the code, once", async () => {
        const code = await consented();
        expect(await exchangeCode(tokenRequest(code))).toEqual({ access_token: 'bronto_secret', token_type: 'Bearer', scope: 'songbook.read' });
        expect(issued).toEqual([{ name: 'backline', client: 'backline', scopes: ['songbook.read'] }]);
        expect(await grantError(exchangeCode(tokenRequest(code)))).toBe('invalid_grant');
    });

    it('refuses another verifier, client or redirect, and the code is gone', async () => {
        const wrong: Record<string, string>[] = [{ code_verifier: verifier + 'x' }, { client_id: 'other' }, { redirect_uri: 'http://127.0.0.1:4568/callback' }];
        for (const fields of wrong) {
            const code = await consented();
            expect(await grantError(exchangeCode(tokenRequest(code, fields))), JSON.stringify(fields)).toBe('invalid_grant');
            expect(await grantError(exchangeCode(tokenRequest(code)))).toBe('invalid_grant');
        }
        expect(issued).toEqual([]);
    });

    it('refuses an expired code, other grants, and people who may no longer sign in', async () => {
        vi.useFakeTimers();
        const expired = await consented();
        vi.advanceTimersByTime(61_000);
        expect(await grantError(exchangeCode(tokenRequest(expired)))).toBe('invalid_grant');
        vi.useRealTimers();
        expect(await grantError(exchangeCode(tokenRequest(await consented(), { grant_type: 'refresh_token' })))).toBe('unsupported_grant_type');
        activeUser = null;
        expect(await grantError(exchangeCode(tokenRequest(await consented())))).toBe('invalid_grant');
    });
});
