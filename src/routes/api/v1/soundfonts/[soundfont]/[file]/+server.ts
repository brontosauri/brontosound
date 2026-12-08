import { endpoint } from '$lib/server/http/endpoint';
import { readSoundfontFile } from '$lib/server/files/soundfonts';

export const GET = endpoint('GET /soundfonts/[soundfont]/[file]', async ({ params }) => {
    const file = await readSoundfontFile(params.soundfont, params.file);
    return new Response(new Uint8Array(file), {
        headers: {
            'Content-Type': 'application/octet-stream',
            'Cache-Control': 'private, max-age=604800', // a week: soundfonts don't change
        },
    });
});
