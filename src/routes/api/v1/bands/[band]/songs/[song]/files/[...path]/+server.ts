import { endpoint } from '$lib/server/http/endpoint';
import { deleteSongFile, readSongFile, writeSongFile } from '$lib/server/files/songFolder';
import { uploadedFile } from '$lib/server/herd/quotas';

export const GET = endpoint('GET /bands/[band]/songs/[song]/files/[...path]', async ({ access, params }) => {
    const file = await readSongFile(access.band, params.song, params.path);
    return new Response(file.stream, {
        headers: {
            'Content-Type': 'application/octet-stream',
            'Content-Length': String(file.size),
            'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(params.path.split('/').pop()!)}`,
        },
    });
});

export const POST = endpoint('POST /bands/[band]/songs/[song]/files/[...path]', async ({ access, params, event }) =>
    writeSongFile(access.band, params.song, params.path, await uploadedFile(access.band, event.request), false));

export const PUT = endpoint('PUT /bands/[band]/songs/[song]/files/[...path]', async ({ access, params, event }) =>
    writeSongFile(access.band, params.song, params.path, await uploadedFile(access.band, event.request), true));

export const DELETE = endpoint('DELETE /bands/[band]/songs/[song]/files/[...path]', ({ access, params }) =>
    deleteSongFile(access.band, params.song, params.path));
