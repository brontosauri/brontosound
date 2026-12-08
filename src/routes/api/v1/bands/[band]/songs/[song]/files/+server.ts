import { endpoint } from '$lib/server/endpoint';
import { listSongFiles } from '$lib/server/songFolder';

export const GET = endpoint('GET /bands/[band]/songs/[song]/files', ({ access, params, query }) => listSongFiles(access.band, params.song, query.folder));
