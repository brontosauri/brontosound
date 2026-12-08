import { endpoint } from '$lib/server/endpoint';
import { syncSongsFolder } from '$lib/server/songs';

export const POST = endpoint('POST /bands/[band]/songs/sync', ({ access }) => syncSongsFolder(access.band));
