import { endpoint } from '$lib/server/http/endpoint';
import { syncSongsFolder } from '$lib/server/files/songs';

export const POST = endpoint('POST /bands/[band]/songs/sync', ({ access }) => syncSongsFolder(access.band));
