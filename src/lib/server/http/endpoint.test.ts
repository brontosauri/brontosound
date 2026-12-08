import { describe, expect, it } from 'vitest';
import { isHttpError, type RequestEvent } from '@sveltejs/kit';
import type { Permission } from '$lib/auth/permissions';
import { endpoint } from './endpoint';

const access = { user: { id: 1 }, band: { id: 7 }, membership: { id: 3 }, permissions: new Set<Permission>(['songbook.write']) };

/** A request to `path` with this body, as the hook leaves it */
function event(params: Record<string, string>, body?: string): RequestEvent {
    const url = new URL('http://localhost/api/v1/bands/7/songs/1');
    return { url, params, request: new Request(url, { method: 'PATCH', body }), locals: { access } } as unknown as RequestEvent;
}

async function refusal(response: unknown): Promise<string> {
    try {
        await response;
    } catch (e) {
        if (isHttpError(e) && e.status == 400) return e.body.message;
        throw e;
    }
    throw new Error('Not refused');
}

describe('endpoint', () => {
    const song = { id: 1, title: 'Autumn Leaves', artist: '', folder: 'Autumn Leaves', tags: [], pins: { document: null, audio: null }, added: '2026-12-08T10:00:00.000Z' };
    const patch = endpoint('PATCH /bands/[band]/songs/[song]', async ({ access, params, body }) => ({ ...song, id: params.song, ...body, band: access.band }));

    it('hands the handler its input, parsed, and sends its response as the schema has it', async () => {
        const response = await patch(event({ band: '7', song: '1' }, JSON.stringify({ title: ' Blue in Green ' })));
        expect(await response.json()).toEqual({ ...song, title: 'Blue in Green' });
    });

    it('refuses what the schemas refuse, naming the field', async () => {
        expect(await refusal(patch(event({ band: '7', song: 'one' }, '{}')))).toMatch(/^song: /);
        expect(await refusal(patch(event({ band: '7', song: '1' }, JSON.stringify({ title: '' }))))).toMatch(/^title: /);
        expect(await refusal(patch(event({ band: '7', song: '1' }, 'title')))).toBe('The body must be JSON');
    });

    it('takes files as application/octet-stream only', async () => {
        const put = endpoint('PUT /bands/[band]/songs/[song]/files/[...path]', async () => {});
        const sent = (type?: string) => {
            const request = new Request('http://localhost/', { method: 'PUT', body: 'chords', headers: type ? { 'Content-Type': type } : {} });
            return put({ ...event({ band: '7', song: '1', path: 'chords.chordpro' }), request });
        };
        expect((await sent('application/octet-stream')).status).toBe(204);
        await expect(sent()).rejects.toMatchObject({ status: 415 });
    });

    it('answers 204 when the operation has no response', async () => {
        const remove = endpoint('DELETE /bands/[band]/songs/[song]', async () => {});
        expect((await remove(event({ band: '7', song: '1' }))).status).toBe(204);
    });
});
