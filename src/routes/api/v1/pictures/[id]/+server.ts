import { endpoint } from '$lib/server/http/endpoint';
import { findPicture } from '$lib/server/users/pictures';

// Public, like the profiles that show it. Its type is checked (pictures.ts): an image, to show and to share. It never
// changes: new pictures get new ids
export const GET = endpoint('GET /pictures/[id]', async ({ params }) => {
    const picture = await findPicture(params.id);
    return new Response(new Uint8Array(picture.data), {
        headers: {
            'Content-Type': picture.mime,
            'Cache-Control': 'public, max-age=31536000, immutable',
            'Content-Security-Policy': "default-src 'none'",
        },
    });
});
