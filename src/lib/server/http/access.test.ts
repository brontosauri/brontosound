import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isHttpError } from '@sveltejs/kit';
import { BandRole, type Band, type Membership } from '$lib/db/entities/band';
import { HerdRole, type User } from '$lib/db/entities/user';
import type { Permission } from '$lib/auth/permissions';
import { accessOf, authorize, bandKeyOf, routePermission, type Access } from './access';

const band = { id: 7, handle: 'the-ammonites', suspendedDate: null } as Band;
let membership: Membership | null = null;
let liveGuest = false;
let adminsNeedTwoStep = false;

vi.mock('../bands', () => ({ findBand: async () => band }));
vi.mock('../bands/members', () => ({ findMembership: async () => membership }));
vi.mock('../bands/backline/liveSession', () => ({ GUEST_COOKIE: 'backlineGuest', isLiveGuest: () => liveGuest }));
vi.mock('../herd/herdSettings', () => ({ herdSettings: () => ({ adminsNeedTwoStep }) }));
vi.mock('../users', () => ({ findActiveUser: async () => null }));

const person = (fields: Partial<User> = {}) => ({ id: 1, herdRole: HerdRole.USER, mustAcceptTerms: false, totpEnabled: false, ...fields }) as User;

/** A person's access inside the band, with `role` in it, or not in it */
async function memberAccess(role: BandRole | null, user = person()): Promise<Access> {
    membership = role ? { id: 3, role, band } as Membership : null;
    return accessOf({ user, token: null, guestToken: null }, { handle: band.handle });
}

function statusOf(access: Access, permission: Permission): number {
    try {
        authorize(access, permission);
        return 200;
    } catch (e) {
        if (isHttpError(e)) return e.status;
        throw e;
    }
}

beforeEach(() => {
    membership = null;
    liveGuest = false;
    adminsNeedTwoStep = false;
});

describe('authorize', () => {
    it('lets viewers read, not write', async () => {
        const access = await memberAccess(BandRole.VIEWER);
        expect(statusOf(access, 'songbook.read')).toBe(200);
        for (const permission of ['songbook.write', 'live.write', 'band.manage', 'members.manage'] as const) {
            expect(statusOf(access, permission)).toBe(403);
        }
    });

    it('lets editors write songs and gigs, not band settings', async () => {
        const access = await memberAccess(BandRole.EDITOR);
        expect(statusOf(access, 'songbook.write')).toBe(200);
        expect(statusOf(access, 'live.write')).toBe(200);
        expect(statusOf(access, 'band.manage')).toBe(403);
    });

    it("lets editors host the band's live session, and viewers join it", async () => {
        expect(statusOf(await memberAccess(BandRole.EDITOR), 'backline.host')).toBe(200);
        expect(statusOf(await memberAccess(BandRole.VIEWER), 'backline.host')).toBe(403);
        expect(statusOf(await memberAccess(BandRole.VIEWER), 'backline.join')).toBe(200);
    });

    it('gives the band of the request', async () => {
        expect(authorize(await memberAccess(BandRole.OWNER), 'members.manage').band.handle).toBe('the-ammonites');
    });

    it("hides a band from who isn't in it, herd admins too", async () => {
        const admin = await memberAccess(null, person({ herdRole: HerdRole.ADMIN }));
        expect(statusOf(admin, 'songbook.read')).toBe(404);
        expect(statusOf(admin, 'herd.admin')).toBe(200);
        expect(statusOf(await memberAccess(BandRole.OWNER), 'herd.admin')).toBe(403);
    });

    it('asks visitors to sign in', async () => {
        const visitor = await accessOf({ user: null, token: null, guestToken: null }, { handle: band.handle });
        expect(statusOf(visitor, 'band.read')).toBe(401);
        expect(statusOf(visitor, 'account.read')).toBe(401);
    });

    it('gives nothing until the Terms are accepted', async () => {
        const access = await memberAccess(BandRole.OWNER, person({ mustAcceptTerms: true }));
        expect(access.permissions.size).toBe(0);
        expect(statusOf(access, 'account.read')).toBe(403);
    });

    it("gives nothing in a band the herd's admins suspended", async () => {
        membership = { id: 3, role: BandRole.OWNER, band: { ...band, suspendedDate: new Date() } } as Membership;
        const access = await accessOf({ user: person(), token: null, guestToken: null }, { handle: band.handle });
        expect(statusOf(access, 'band.read')).toBe(403);
        expect(statusOf(access, 'account.read')).toBe(200);
    });

    it('makes herd admins without two-step verification ordinary users, when the herd asks for it', async () => {
        adminsNeedTwoStep = true;
        expect(statusOf(await memberAccess(null, person({ herdRole: HerdRole.ADMIN })), 'herd.admin')).toBe(403);
        expect(statusOf(await memberAccess(null, person({ herdRole: HerdRole.ADMIN, totpEnabled: true })), 'herd.admin')).toBe(200);
    });

    it("keeps a token within its scopes, and says which it lacks", async () => {
        membership = { id: 3, role: BandRole.VIEWER, band } as Membership;
        const access = await accessOf({ user: person(), token: { id: 1, scopes: new Set(['songbook.read', 'songbook.write']) }, guestToken: null }, { id: band.id });
        expect(statusOf(access, 'songbook.read')).toBe(200);
        expect(statusOf(access, 'songbook.write')).toBe(403); // a viewer's token does what a viewer may
        expect(statusOf(access, 'live.read')).toBe(403);
        expect(() => authorize(access, 'live.read')).toThrow(expect.objectContaining({ body: { message: 'The token lacks the live.read scope' } }));
    });

    it('lets live guests join, and nothing else', async () => {
        liveGuest = true;
        const guest = await accessOf({ user: null, token: null, guestToken: 'token' }, { handle: band.handle });
        expect(authorize(guest, 'backline.join')).toMatchObject({ band: { id: band.id }, guestToken: 'token' });
        expect(statusOf(guest, 'band.read')).toBe(403);
        liveGuest = false;
        expect(statusOf(await accessOf({ user: null, token: null, guestToken: 'token' }, { handle: band.handle }), 'backline.join')).toBe(401);
    });
});

describe('routePermission', () => {
    const permission = (routeId: string | null, method = 'GET') => routePermission(routeId, method);

    it("asks band membership on the band's pages, not its public profile", () => {
        expect(permission('/@[handle]/(app)/dashboard')).toBe('band.read');
        expect(permission('/@[handle]')).toBeNull();
        expect(permission('/@[handle]/backline/live')).toBeNull();
    });

    it('asks herd admins on admin pages, and a signed-in person elsewhere', () => {
        expect(permission('/admin')).toBe('herd.admin');
        expect(permission('/admin/users')).toBe('herd.admin');
        expect(permission('/administrators')).toBe('account.read');
        expect(permission('/home')).toBe('account.read');
        expect(permission(null)).toBeNull();
    });

    it("asks a signed-in person to consent to an app, and nothing of OAuth's other endpoints", () => {
        expect(permission('/oauth/authorize')).toBe('account.read');
        expect(permission('/oauth/token', 'POST')).toBeNull();
        expect(permission('/oauth/revoke', 'POST')).toBeNull();
        expect(permission('/.well-known/oauth-protected-resource')).toBeNull();
    });

    it("asks the API operation's own permission, and refuses methods it doesn't have", () => {
        expect(permission('/api/v1/bands/[band]/songs')).toBe('songbook.read');
        expect(permission('/api/v1/bands/[band]/songs', 'HEAD')).toBe('songbook.read');
        expect(permission('/api/v1/bands/[band]/songs', 'POST')).toBe('songbook.write');
        expect(permission('/api/v1/openapi.json')).toBeNull();
        expect(() => permission('/api/v1/bands/[band]/songs', 'DELETE')).toThrow(expect.objectContaining({ status: 405 }));
    });
});

describe('bandKeyOf', () => {
    it('finds the band by id in the API, by handle on pages', () => {
        expect(bandKeyOf({ band: '7' })).toEqual({ id: 7 });
        expect(bandKeyOf({ band: '7a' })).toBeNull();
        expect(bandKeyOf({ handle: 'the-ammonites' })).toEqual({ handle: 'the-ammonites' });
        expect(bandKeyOf({})).toBeNull();
    });
});
