import TypeOrm from '$lib/db';
import { BacklineLink } from '$lib/dbEntities/backline';
import type { Band } from '$lib/dbEntities/band';
import type { User } from '$lib/dbEntities/user';
import { dropHost } from '$lib/server/backline/liveSession';
import { listMemberships } from '$lib/server/bands';
import { hashToken, newToken } from '$lib/server/tokens';
import { randomBytes } from 'node:crypto';
import { error } from '@sveltejs/kit';

// Linking a Backline to an account (docs/backline.md): Backline asks for a request here, opens /backline/link with it,
// the user confirms there, and Backline, asking every few seconds, gets its token, once. Only then is it linked
const LINK_REQUEST_MS = 10 * 60 * 1000;

export type LinkRequestState = 'waiting' | 'confirmed' | 'linked';

interface LinkRequest {
    expires: number;
    state: LinkRequestState;
    userId?: number; // who confirmed it
}

const requests = new Map<string, LinkRequest>();

export function isLinkRequest(request: unknown): request is string {
    return typeof request === 'string' && /^[0-9a-f]{32}$/.test(request);
}

/** The request, while it lasts */
function findRequest(request: string): LinkRequest | null {
    const now = Date.now();
    requests.forEach((r, key) => r.expires < now && requests.delete(key));
    return requests.get(request) ?? null;
}

/** A new request, for Backline to open /backline/link with */
export function newLinkRequest(): string {
    const request = randomBytes(16).toString('hex');
    requests.set(request, { expires: Date.now() + LINK_REQUEST_MS, state: 'waiting' });
    return request;
}

/** Where the request is at; null when it doesn't exist or expired */
export function linkRequestState(request: string): LinkRequestState | null {
    return findRequest(request)?.state ?? null;
}

/** The user confirms the request is their Backline's. False when it is gone or confirmed already */
export function confirmLink(request: string, userId: number): boolean {
    const found = findRequest(request);
    if (found?.state !== 'waiting') {
        return false;
    }
    Object.assign(found, { state: 'confirmed', userId });
    return true;
}

/** Links the Backline that made a confirmed request: its token, once. Null until confirmed */
export async function claimLink(request: string): Promise<string | null> {
    const found = findRequest(request);
    if (found?.state !== 'confirmed' || !found.userId) {
        return null;
    }
    found.state = 'linked';
    const token = newToken();
    const links = await TypeOrm.getRepository(BacklineLink);
    await links.save(links.create({ tokenHash: hashToken(token), createdBy: { id: found.userId } }));
    return token;
}

export async function listLinks(userId: number): Promise<{ id: number, creationDate?: Date }[]> {
    const links = await (await TypeOrm.getRepository(BacklineLink)).findBy({ createdBy: { id: userId } });
    return links.map(({ id, creationDate }) => ({ id, creationDate }));
}

export async function removeLink(userId: number, id: number): Promise<void> {
    const links = await TypeOrm.getRepository(BacklineLink);
    const link = await links.findOneBy({ id, createdBy: { id: userId } });
    if (link) {
        await links.remove(link);
        dropHost(link.tokenHash);
    }
}

/** Removes a user's links, and cuts off their Backline if it is live */
export async function removeLinksOf(userId: number): Promise<void> {
    const links = await TypeOrm.getRepository(BacklineLink);
    const userLinks = await links.findBy({ createdBy: { id: userId } });
    await links.remove(userLinks);
    userLinks.forEach(link => dropHost(link.tokenHash));
}

/** The active user a Backline's token belongs to */
export async function findLink(token: string): Promise<{ user: User, tokenHash: string } | null> {
    const tokenHash = hashToken(token);
    const user = (await (await TypeOrm.getRepository(BacklineLink)).findOneBy({ tokenHash }))?.createdBy;
    return user && !user.removedDate && !user.suspendedDate ? { user, tokenHash } : null;
}

/** The account a request's bearer token belongs to: 401 for an unknown token */
export async function requireLink(request: Request): Promise<{ user: User, tokenHash: string }> {
    const token = request.headers.get('authorization')?.replace(/^Bearer /, '');
    const link = token ? await findLink(token) : null;
    if (!link) {
        error(401, 'Unknown token');
    }
    return link;
}

/** What Backline shows of the account, and the bands it may share with */
export async function accountOf(user: User) {
    const bands = (await listMemberships(user.id)).map(({ band }) => band).filter(band => !band.suspendedDate);
    return { name: user.name, handle: user.handle, bands: bands.map(({ id, handle, name }) => ({ id, handle, name })) };
}

/** One of the user's bands, by id; null when they aren't in it (any more) */
export async function bandOf(user: User, bandId: number): Promise<Band | null> {
    const band = (await listMemberships(user.id)).find(({ band }) => band.id === bandId)?.band;
    return band && !band.suspendedDate ? band : null;
}
