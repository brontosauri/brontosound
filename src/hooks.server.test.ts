import { describe, expect, it, vi } from 'vitest';
import { isHttpError, isRedirect, type RequestEvent } from '@sveltejs/kit';

vi.mock('./auth', () => ({ handle: vi.fn() }));
vi.mock('$lib/server/users', () => ({ ensureDefaultAdmin: vi.fn(), findActiveUser: vi.fn(async (id: number) => ({ id, herdRole: 'admin' })) }));
// User 1 is in band `the-ammonites`, id 7
vi.mock('$lib/server/bands', () => ({
    findMembership: vi.fn(async (key: { handle?: string, id?: number }, userId: number) =>
        (key.handle == 'the-ammonites' || key.id == 7) && userId == 1 ? { role: 'viewer', band: { id: 7, handle: 'the-ammonites' } } : null),
}));
vi.mock('$lib/server/herdSettings', () => ({ herdSettings: () => ({ adminsNeedTwoStep: false }) }));

import { accessHandle, apiNotFoundHandle, handleError } from './hooks.server';

/** What the guard does for a visitor (no session), or user `userId`, on `path`: SvelteKit matched it to route `routeId` */
async function visit(path: string, routeId: string | null, userId?: number, params: Record<string, string> = {}, method = 'GET'): Promise<number> {
    const auth = async () => userId ? { user: { id: String(userId) } } : null;
    const url = new URL(`http://localhost${path}`);
    const event = { url, request: new Request(url, { method }), route: { id: routeId }, params, locals: { auth }, cookies: { get: () => undefined } };
    try {
        await accessHandle({ event: event as unknown as RequestEvent, resolve: async () => new Response('ok') });
        return 200;
    } catch (e) {
        if (isHttpError(e) || isRedirect(e)) return e.status;
        throw e;
    }
}

describe('access guard', () => {
    it('turns visitors away from API and app routes, also when the path is percent-encoded', async () => {
        expect(await visit('/api/v1/bands/1/songs', '/api/v1/bands/[band]/songs')).toBe(401);
        expect(await visit('/%61pi/v1/bands/1/songs', '/api/v1/bands/[band]/songs')).toBe(401);
        expect(await visit('/@band/%73ettings', '/@[handle]/(app)/settings')).toBe(303);
        expect(await visit('/me', '/me')).toBe(303);
    });

    it('lets visitors into public routes and 404s', async () => {
        for (const route of ['/', '/signin', '/signout', '/backline/host', '/backline/link']) {
            expect(await visit(route, route)).toBe(200);
        }
        expect(await visit('/@band/backline/live', '/@[handle]/backline/live')).toBe(200);
        expect(await visit('/@band/backline/live/client', '/@[handle]/backline/live/client', undefined, { handle: 'band' })).toBe(401);
        expect(await visit('/@band/backline', '/@[handle]/(app)/backline')).toBe(303);
        expect(await visit('/nowhere', null)).toBe(200);
    });

    it('turns visitors away from routes that are not listed as public', async () => {
        expect(await visit('/backlineish', '/backlineish')).toBe(303);
    });

    it("opens a band's pages to its members only, not to herd admins", async () => {
        const settings = (handle: string, userId: number) => visit(`/@${handle}/settings`, '/@[handle]/(app)/settings', userId, { handle });
        expect(await settings('the-ammonites', 1)).toBe(200);
        expect(await settings('the-ammonites', 2)).toBe(404);
        expect(await settings('velvet-ferns', 1)).toBe(404);
    });
});

describe('API guard', () => {
    const songs = (band: string, userId?: number, method?: string) =>
        visit(`/api/v1/bands/${band}/songs`, '/api/v1/bands/[band]/songs', userId, { band }, method);

    it("opens a band's operations to who has their permission, by the band's id", async () => {
        expect(await songs('7', 1)).toBe(200);
        expect(await songs('7', 1, 'POST')).toBe(403);
        expect(await songs('8', 1)).toBe(404);
        expect(await songs('7')).toBe(401);
    });

    it('answers unknown paths with a 404 of its own', async () => {
        const event = { url: new URL('http://localhost/api/v1/nowhere'), route: { id: null } } as RequestEvent;
        await expect(apiNotFoundHandle({ event, resolve: async () => new Response('page') })).rejects.toMatchObject({ status: 404 });
    });

    it('refuses methods the route table lacks, and opens public operations to anyone', async () => {
        expect(await songs('7', 1, 'DELETE')).toBe(405);
        expect(await visit('/api/v1/openapi.json', '/api/v1/openapi.json')).toBe(200);
    });
});

describe('error handler', () => {
    const handle = (status: number, error: unknown) =>
        handleError({ error, status, message: status == 404 ? 'Not Found' : 'Internal Error', event: {} as RequestEvent });

    it('keeps unexpected error details out of responses', () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const response = handle(500, new Error("ENOENT: no such file, open '/app/data/x'"));
        expect(response).toEqual({ message: expect.stringMatching(/^Something went wrong \(error [0-9a-f]{8}\)$/) });
        expect(console.error).toHaveBeenCalledWith(expect.stringContaining('Error '), expect.any(Error));
    });

    it('passes 4xx messages through', () => {
        expect(handle(404, new Error('Not found: /nowhere'))).toEqual({ message: 'Not Found' });
    });
});
