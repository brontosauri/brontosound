import { error } from '@sveltejs/kit';
import { z } from 'zod';
import TypeOrm from '$lib/db';
import { ApiToken, type User } from '$lib/db/entities/user';
import { SCOPE_NAMES, type Scope } from '$lib/api/scopes';
import { Checkbox } from '$lib/schemas';
import { dropHost } from '../bands/backline/liveSession';
import { hashToken, newToken } from './tokens';
import { findActiveUser } from '../users';

// Tokens that sign in to the API (docs/authentication.md): personal ones, made in Profile → Apps for scripts, and the
// ones apps are granted. Each does what its scopes allow, within what its person may; only its hash is kept

const PREFIX = 'bronto_'; // tells a token apart where it shouldn't be: in code, in logs
const TOUCH_MS = 60 * 60_000; // how stale `lastUsedDate` may get, to spare a write per request

/** A token, as Profile → Apps lists it */
export interface TokenView {
    id: number;
    name: string;
    app: boolean; // granted to an app, else personal
    scopes: Scope[];
    created: Date;
    lastUsed: Date | null;
}

export async function listTokens(user: User): Promise<TokenView[]> {
    const tokens = await (await TypeOrm.getRepository(ApiToken)).find({ where: { createdBy: { id: user.id } }, order: { creationDate: 'DESC' } });
    return tokens.map(({ id, name, client, scopes, creationDate, lastUsedDate }) =>
        ({ id, name, app: client !== null, scopes, created: creationDate, lastUsed: lastUsedDate }));
}

/** The fields of a new personal token: its name, and a checkbox per scope */
export const TokenForm = z.object({
    name: z.string().trim().min(1, 'Name the token').max(100),
    ...Object.fromEntries(SCOPE_NAMES.map(scope => [scope, Checkbox])) as Record<Scope, typeof Checkbox>,
}).transform(({ name, ...checked }) => ({ name, scopes: SCOPE_NAMES.filter(scope => checked[scope]) }))
    .refine(({ scopes }) => scopes.length > 0, 'Pick what the token may do');

/** A personal token: its secret, which only its creator sees, once */
export async function createPersonalToken(user: User, { name, scopes }: z.output<typeof TokenForm>): Promise<string> {
    return await issueToken(user, { name, client: null, scopes });
}

/** A new token of `user`'s, personal or an app's (`client`): its secret, which is not kept */
export async function issueToken(user: User, { name, client, scopes }: Pick<ApiToken, 'name' | 'client' | 'scopes'>): Promise<string> {
    const secret = PREFIX + newToken();
    const tokens = await TypeOrm.getRepository(ApiToken);
    await tokens.save(tokens.create({ name, client, scopes, tokenHash: hashToken(secret), createdBy: user }));
    return secret;
}

export async function revokeToken(user: User, id: number): Promise<void> {
    const token = await (await TypeOrm.getRepository(ApiToken)).findOneBy({ id, createdBy: { id: user.id } });
    if (!token) error(404, 'No such token');
    await revoke([token]);
}

/** Whoever holds a token may revoke it, as apps do when signing out (`/oauth/revoke`); an unknown one is gone already */
export async function revokeSecret(secret: string): Promise<void> {
    await revoke(await (await TypeOrm.getRepository(ApiToken)).findBy({ tokenHash: hashToken(secret) }));
}

/** A removed or suspended person's tokens go */
export async function removeTokensOf(userId: number): Promise<void> {
    await revoke(await (await TypeOrm.getRepository(ApiToken)).findBy({ createdBy: { id: userId } }));
}

/** Tokens go, and so do the live sessions they host */
async function revoke(tokens: ApiToken[]): Promise<void> {
    tokens.forEach(token => dropHost(token.id));
    await (await TypeOrm.getRepository(ApiToken)).remove(tokens);
}

/** Who a token's secret signs in, and its scopes; null for an unknown token, or a person who may not sign in */
export async function findToken(secret: string): Promise<{ id: number, user: User, scopes: Scope[] } | null> {
    const tokens = await TypeOrm.getRepository(ApiToken);
    const token = await tokens.findOneBy({ tokenHash: hashToken(secret) });
    const user = token && await findActiveUser(token.createdBy.id);
    if (!token || !user) return null;
    const now = new Date();
    if (!token.lastUsedDate || now.getTime() - token.lastUsedDate.getTime() > TOUCH_MS) {
        await tokens.update(token.id, { lastUsedDate: now });
    }
    return { id: token.id, user, scopes: token.scopes };
}
