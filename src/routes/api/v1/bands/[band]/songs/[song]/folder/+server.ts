import { endpoint } from '$lib/server/http/endpoint';
import { makeSongFolder } from '$lib/server/files/songs';

export const PUT = endpoint('PUT /bands/[band]/songs/[song]/folder', ({ access, params }) => makeSongFolder(access.band, params.song));
