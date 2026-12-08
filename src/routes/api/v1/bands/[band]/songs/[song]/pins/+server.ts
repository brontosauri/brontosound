import { endpoint } from '$lib/server/http/endpoint';
import { setPins } from '$lib/server/files/songs';

export const PUT = endpoint('PUT /bands/[band]/songs/[song]/pins', ({ access, params, body }) => setPins(access.band, params.song, body));
