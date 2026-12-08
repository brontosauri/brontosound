import { endpoint } from '$lib/server/http/endpoint';
import { setTags } from '$lib/server/files/songs';

export const PUT = endpoint('PUT /bands/[band]/songs/[song]/tags', ({ access, params, body }) => setTags(access.band, params.song, body));
