import { endpoint } from '$lib/server/http/endpoint';
import { createSong, listSongs } from '$lib/server/files/songs';

export const GET = endpoint('GET /bands/[band]/songs', ({ access }) => listSongs(access.band));
export const POST = endpoint('POST /bands/[band]/songs', ({ access, body }) => createSong(access.band, body));
