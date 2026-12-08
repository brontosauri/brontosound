import { endpoint } from '$lib/server/http/endpoint';
import { listSongFiles } from '$lib/server/files/songFolder';

export const GET = endpoint('GET /bands/[band]/songs/[song]/files', ({ access, params, query }) => listSongFiles(access.band, params.song, query.folder));
