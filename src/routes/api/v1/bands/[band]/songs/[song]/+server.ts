import { endpoint } from '$lib/server/http/endpoint';
import { changeSong, findSong, removeSong } from '$lib/server/files/songs';

export const GET = endpoint('GET /bands/[band]/songs/[song]', ({ access, params }) => findSong(access.band, params.song));
export const PATCH = endpoint('PATCH /bands/[band]/songs/[song]', ({ access, params, body }) => changeSong(access.band, params.song, body));
export const DELETE = endpoint('DELETE /bands/[band]/songs/[song]', ({ access, params }) => removeSong(access.band, params.song));
