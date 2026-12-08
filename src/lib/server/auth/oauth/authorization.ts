import { createHash } from 'node:crypto';
import { error, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import type { User } from '$lib/db/entities/user';
import { SCOPE_NAMES, type Scope } from '$lib/api/scopes';
import { issueToken } from '../apiTokens';
import { newToken } from '../tokens';
import { findActiveUser } from '../../users';
import { findClient, type Client } from './clients';
import { OAuthError } from './endpoint';

// Apps get a token as OAuth 2.1 has it (docs/authentication.md): the person consents to what an app asks
// (/oauth/authorize); the app gets a code, single use and short-lived, and exchanges it for the token (/oauth/token),
// proving with PKCE (S256) that it is the app that asked.

/** What an app asks for, the person consenting */
export interface AuthorizationRequest {
    client: Client;
    redirectUri: string;
    scopes: Scope[];
    challenge: string; // PKCE: the SHA-256 of a secret only the app knows, base64url
    state: string | null;
}

const AuthorizationQuery = z.object({
    response_type: z.literal('code', 'response_type: only "code"'),
    code_challenge: z.string().regex(/^[\w-]{43}$/, 'code_challenge: a SHA-256, base64url'),
    code_challenge_method: z.literal('S256', 'code_challenge_method: only "S256"'),
    scope: z.string().optional(),
});

/**
 * The request in /oauth/authorize's query. A client_id or redirect_uri in doubt is a 400, for the person to see;
 * anything else wrong goes back to the app, as OAuth errors do
 */
export async function authorizationRequest(query: URLSearchParams): Promise<AuthorizationRequest> {
    const clientId = query.get('client_id');
    const redirectUri = query.get('redirect_uri');
    if (!clientId || !redirectUri) error(400, 'The app sent no client_id or redirect_uri');
    const client = await findClient(clientId, redirectUri);
    const back = { redirectUri, state: query.get('state') };

    const parsed = AuthorizationQuery.safeParse(Object.fromEntries(query));
    if (!parsed.success) redirect(303, answerUrl(back, { error: 'invalid_request', error_description: parsed.error.issues[0].message }));
    const scopes = scopesOf(parsed.data.scope);
    if (!scopes) redirect(303, answerUrl(back, { error: 'invalid_scope', error_description: `Scopes are ${SCOPE_NAMES.join(', ')}` }));
    return { ...back, client, scopes, challenge: parsed.data.code_challenge };
}

/** The scopes asked, space-separated; all of them when none are named (the person sees which). Null for an unknown one */
function scopesOf(scope: string | undefined): Scope[] | null {
    const names = scope?.split(' ').filter(Boolean) ?? [];
    if (!names.length) return SCOPE_NAMES;
    if (!names.every(name => SCOPE_NAMES.includes(name as Scope))) return null;
    return SCOPE_NAMES.filter(name => names.includes(name));
}

/** Where the app gets its answer: its redirect URI, with the answer and its state */
export function answerUrl({ redirectUri, state }: Pick<AuthorizationRequest, 'redirectUri' | 'state'>, answer: Record<string, string>): string {
    const url = new URL(redirectUri);
    for (const [name, value] of Object.entries(answer)) url.searchParams.set(name, value);
    if (state !== null) url.searchParams.set('state', state);
    return url.href;
}

// Codes the person consented to, until exchanged. In memory: they live a minute, and a restart only asks to consent again
const CODE_MS = 60_000;
const codes = new Map<string, { userId: number, request: AuthorizationRequest, expires: number }>();

/** The code `user` consented to give the app, for its token */
export function issueCode(user: User, request: AuthorizationRequest): string {
    const now = Date.now();
    for (const [code, { expires }] of codes) {
        if (expires < now) codes.delete(code);
    }
    const code = newToken();
    codes.set(code, { userId: user.id, request, expires: now + CODE_MS });
    return code;
}

export const TokenRequest = z.object({
    grant_type: z.string(),
    code: z.string(),
    client_id: z.string(),
    redirect_uri: z.string(),
    code_verifier: z.string().regex(/^[\w.~-]{43,128}$/, 'code_verifier: 43 to 128 letters, digits and -._~'),
});

/** What /oauth/token answers: a token, which works until revoked */
export interface TokenResponse {
    access_token: string;
    token_type: 'Bearer';
    scope: string;
}

/** The token for a code: once, to the app it was issued to, at the same redirect URI, with the PKCE secret */
export async function exchangeCode(request: z.output<typeof TokenRequest>): Promise<TokenResponse> {
    if (request.grant_type != 'authorization_code') throw new OAuthError('unsupported_grant_type', 'Only authorization_code');
    const issued = codes.get(request.code);
    codes.delete(request.code);
    if (!issued || issued.expires < Date.now()) throw new OAuthError('invalid_grant', 'Unknown or expired code');
    const { client, redirectUri, scopes, challenge } = issued.request;
    if (client.id != request.client_id || redirectUri != request.redirect_uri) throw new OAuthError('invalid_grant', 'The code is for another client_id or redirect_uri');
    if (!provesChallenge(request.code_verifier, challenge)) throw new OAuthError('invalid_grant', "The code_verifier doesn't match the code_challenge");
    const user = await findActiveUser(issued.userId);
    if (!user) throw new OAuthError('invalid_grant', 'The account may no longer sign in');
    const token = await issueToken(user, { name: client.name, client: client.id, scopes });
    return { access_token: token, token_type: 'Bearer', scope: scopes.join(' ') };
}

/** PKCE, S256: the challenge is the verifier's SHA-256, base64url */
export function provesChallenge(verifier: string, challenge: string): boolean {
    return createHash('sha256').update(verifier).digest('base64url') == challenge;
}
