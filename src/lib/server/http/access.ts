import { error, type RequestEvent } from '@sveltejs/kit';
import { BandRole, type Band, type Membership } from '$lib/db/entities/band';
import { HerdRole, type User } from '$lib/db/entities/user';
import { isBandPermission, type BandPermission, type GuestPermission, type HerdPermission, type MemberPermission, type Permission } from '$lib/auth/permissions';
import { API_ROOT } from '$lib/api';
import { operationOf } from '$lib/api/routes';
import { GUEST_COOKIE, isLiveGuest } from '../bands/backline/liveSession';
import { findBand, type BandKey } from '../bands';
import { findMembership } from '../bands/members';
import { herdSettings } from '../herd/herdSettings';
import { findActiveUser } from '../users';
import { findToken } from '../auth/apiTokens';

// Who calls and what they may do (docs/authentication.md): worked out once per request, whatever way they signed in
// (`identify`, `accessOf`), and checked by `authorize()` alone.

export interface Access {
    user: User | null;                   // the person signed in
    band: Band | null;                   // the request's band, when the caller is in it: a member, or a live guest
    membership: Membership | null;       // the caller's, in `band`
    token: SignedToken | null;           // the token the person signed in with; null for a session
    guestToken: string | null;           // the caller's live guest token for `band` (a member may hold one too)
    permissions: ReadonlySet<Permission>;
}

/** An API token, as the caller signed in with it: its scopes are the most it may do */
export interface SignedToken {
    id: number;
    scopes: ReadonlySet<Permission>;
}

/** What `authorize()` grants: who the caller is, as far as the permission needs */
export type PersonAccess = Access & { user: User };
export type MemberAccess = PersonAccess & { band: Band, membership: Membership };
export type GuestAccess = Access & { band: Band };
export type Granted<P extends Permission> =
    P extends HerdPermission ? PersonAccess
    : P extends MemberPermission ? MemberAccess
    : P extends GuestPermission ? GuestAccess
    : never;

/** How the caller signed in: as a person (with a token, or a session), and as a guest of a band's live session */
export interface Identity {
    user: User | null;
    token: SignedToken | null;
    guestToken: string | null;
}

const VIEWER: BandPermission[] = ['band.read', 'songbook.read', 'live.read', 'backline.join'];
const EDITOR: BandPermission[] = [...VIEWER, 'songbook.write', 'live.write', 'backline.host'];
const ROLE_PERMISSIONS: Record<BandRole, BandPermission[]> = {
    [BandRole.VIEWER]: VIEWER,
    [BandRole.EDITOR]: EDITOR,
    [BandRole.OWNER]: [...EDITOR, 'band.manage', 'members.manage'],
};
const GUEST_PERMISSIONS: GuestPermission[] = ['backline.join'];

/** A token, sent as `Authorization: Bearer <token>`, wins over cookies */
export async function identify(event: RequestEvent): Promise<Identity> {
    const token = /^Bearer (.+)$/i.exec(event.request.headers.get('authorization') ?? '')?.[1];
    if (token) return await tokenIdentity(token, event.route.id);
    const userId = Number((await event.locals.auth())?.user?.id);
    const user = userId ? await findActiveUser(userId) : null; // looked up every time: removed users lose access at once
    return { user, token: null, guestToken: event.cookies.get(GUEST_COOKIE) ?? null };
}

/** Tokens sign in to the API only: pages and their forms (passwords, two-step, tokens) are a session's */
async function tokenIdentity(token: string, routeId: string | null): Promise<Identity> {
    if (!isApiRoute(routeId)) error(401, 'Tokens sign in to the API only');
    const found = await findToken(token);
    if (!found) error(401, 'Unknown token');
    return { user: found.user, token: { id: found.id, scopes: new Set(found.scopes) }, guestToken: null };
}

/** The band a request is about: `[band]`, its id, in the API; `[handle]` on pages */
export function bandKeyOf(params: Partial<Record<string, string>>): BandKey | null {
    if (params.band) return /^\d+$/.test(params.band) ? { id: Number(params.band) } : null;
    return params.handle ? { handle: params.handle } : null;
}

/** What the caller may do, inside `band` if the request is about one, within a token's scopes */
export async function accessOf({ user, token, guestToken }: Identity, bandKey: BandKey | null): Promise<Access> {
    const membership = user && bandKey ? await findMembership(bandKey, user.id) : null;
    const guestOf = !membership && guestToken && bandKey ? await liveGuestBand(bandKey, guestToken) : null;
    const band = membership?.band ?? guestOf;
    const liveGuest = !!band && !!guestToken && isLiveGuest(band.id, guestToken);
    const person = user && !user.mustAcceptTerms ? user : null; // until they accept the Terms, they may do nothing
    const active = !band?.suspendedDate;
    const granted: Permission[] = [
        ...(person ? herdPermissionsOf(person) : []),
        ...(person && membership && active ? ROLE_PERMISSIONS[membership.role] : []),
        ...(guestOf && active ? GUEST_PERMISSIONS : []),
    ];
    const permissions = token ? granted.filter(permission => token.scopes.has(permission)) : granted;
    return { user, band, membership, token, guestToken: liveGuest ? guestToken : null, permissions: new Set(permissions) };
}

function herdPermissionsOf(user: User): HerdPermission[] {
    const admin = user.herdRole === HerdRole.ADMIN && (user.totpEnabled || !herdSettings().adminsNeedTwoStep);
    return admin ? ['account.read', 'account.write', 'herd.admin'] : ['account.read', 'account.write'];
}

async function liveGuestBand(key: BandKey, guestToken: string): Promise<Band | null> {
    const band = await findBand(key);
    return band && isLiveGuest(band.id, guestToken) ? band : null;
}

/** The caller, if they have `permission`; else the error that says why not */
export function authorize<P extends Permission>(access: Access, permission: P): Granted<P> {
    if (!access.permissions.has(permission)) {
        const [status, message] = refusal(access, permission);
        error(status, message);
    }
    return access as Granted<P>;
}

function refusal({ user, band, token }: Access, permission: Permission): [number, string] {
    if (!user && !band) return [401, 'Sign in first'];
    if (user?.mustAcceptTerms) return [403, 'Accept the Terms first'];
    if (isBandPermission(permission)) {
        if (!band) return [404, 'Not found']; // a band shows only to its members: others don't see it exists
        if (band.suspendedDate) return [403, `The herd's admins suspended this band: ${band.suspensionReason ?? 'ask them why'}`];
    }
    if (token && !token.scopes.has(permission)) return [403, `The token lacks the ${permission} scope`];
    if (permission === 'herd.admin' && user?.herdRole === HerdRole.ADMIN) {
        return [403, 'Herd admins need two-step verification: turn it on in your profile, then come back'];
    }
    return [403, `This needs the ${permission} permission`];
}

// Routes anyone may open: they check what they show themselves. The API's docs are a page, not one of its operations.
// Apps get tokens from OAuth's endpoints with a code or a token
const OPEN_ROUTES = new Set([
    '/', '/rules', '/[document=legal]/[[date]]', '/signin', '/signout', '/join', '/join/[token]', '/set-password/[token]',
    '/forgot', '/confirm/[token]', '/welcome/[token]', '/accept', '/@[handle]', '/@[handle]/backline/live', `${API_ROOT}/docs`,
    '/.well-known/oauth-authorization-server', '/.well-known/oauth-protected-resource', '/oauth/token', '/oauth/revoke',
]);

/**
 * The permission a route needs, by its id: the route SvelteKit matched, not the URL, which may be percent-encoded
 * (`/%61pi/…` matches `/api/…`). Null for routes anyone may open, and for no route (a 404 has nothing to guard)
 */
export function routePermission(routeId: string | null, method: string): Permission | null {
    if (routeId === null || OPEN_ROUTES.has(routeId)) return null;
    if (isApiRoute(routeId)) return operationPermission(routeId, method);
    if (/^\/@\[handle\]\/\(app\)(\/|$)/.test(routeId)) return 'band.read';
    if (/^\/admin(\/|$)/.test(routeId)) return 'herd.admin';
    return 'account.read';
}

/** An API operation's, from the route table (null: public). A method it lacks is refused */
function operationPermission(routeId: string, method: string): Permission | null {
    const operation = operationOf(routeId, method == 'HEAD' ? 'GET' : method);
    if (!operation) error(405, `No ${method} on ${routeId.slice(API_ROOT.length)}`);
    return operation.public ? null : operation.permission;
}

/** Endpoints that answer JSON: refused with an error, where pages redirect */
export function isApiRoute(routeId: string | null): boolean {
    return !!routeId?.startsWith(`${API_ROOT}/`);
}
