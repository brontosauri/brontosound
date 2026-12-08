import { apiUrl } from '$lib/api';
import type { SongParams } from '$lib/api/routes';
import type { SongFile } from '$lib/api/songbook';

export function joinPath(folderPath: string, name: string): string {
    return folderPath ? `${folderPath}/${name}` : name;
}

/** The folder a file is in, relative to the song folder */
export const folderOf = (file: SongFile): string => file.path.split('/').slice(0, -1).join('/');

/** A file known only by its path, like a pinned file in a folder that isn't listed yet */
export function fileAtPath(path: string): SongFile {
    return { name: path.split('/').pop()!, path, isFolder: false };
}

/** Where the browser reads a song file from (links that save it say `download`) */
export function songFileUrl(song: SongParams, file: SongFile): string {
    return apiUrl('GET /bands/[band]/songs/[song]/files/[...path]', { params: { ...song, path: file.path } });
}

export function formatSize(bytes: number): string {
    const units = ['bytes', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unit = 0;
    while (size >= 1000 && unit < units.length - 1) {
        size /= 1000;
        unit++;
    }
    if (unit == 0) return `${size} ${units[unit]}`;
    return `${size.toFixed(size < 10 ? 1 : 0)} ${units[unit]}`;
}
