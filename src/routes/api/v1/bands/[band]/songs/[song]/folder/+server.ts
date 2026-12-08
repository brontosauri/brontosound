import { endpoint } from '$lib/server/endpoint';
import { makeSongFolder } from '$lib/server/songs';

export const PUT = endpoint('PUT /bands/[band]/songs/[song]/folder', ({ access, params }) => makeSongFolder(access.band, params.song));
