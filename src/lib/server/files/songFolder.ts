import { error } from '@sveltejs/kit';
import type { Band } from '$lib/db/entities/band';
import type { SongFile } from '$lib/api/songbook';
import { pathJoin } from '$lib/urls';
import { joinPath } from '$lib/songFiles/songFile';
import { bandStorage } from './bandStorage';
import { checkUpload, forgetStorageUsed } from '../herd/quotas';
import { songFolderPath, unpinFile } from './songs';
import { FileNotFoundError, type FileStream } from './storage';

// A song's folder: its files, by their path in it, which can't leave it

/** A folder of the song folder ("" is the song folder itself): folders first, then files, by name */
export async function listSongFiles(band: Band, song: number, folder: string): Promise<SongFile[]> {
    const storage = await bandStorage(band);
    const entries = await notFoundAs404(storage.listFolder(await storagePath(band, song, folder)));
    return entries
        .map(entry => ({ ...entry, path: joinPath(folder, entry.name) }))
        .sort((a, b) => Number(b.isFolder) - Number(a.isFolder) || a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}

export async function readSongFile(band: Band, song: number, path: string): Promise<FileStream> {
    const storage = await bandStorage(band);
    return notFoundAs404(storage.readFileStream(await storagePath(band, song, path)));
}

/** The file a request sends: refused by the size it announces, before it's read, when the band's storage can't take it */
export async function uploadedFile(band: Band, request: Request): Promise<Uint8Array> {
    await checkUpload(band, Number(request.headers.get('content-length')) || 0);
    return new Uint8Array(await request.arrayBuffer());
}

/** Write a file of the song folder. Without `replace`, an existing file is a 409 */
export async function writeSongFile(band: Band, song: number, path: string, data: Uint8Array, replace: boolean): Promise<void> {
    const storage = await bandStorage(band);
    const target = await storagePath(band, song, path);
    if (!replace && await storage.fileExists(target)) error(409, `There's already a file called ${path.split('/').pop()} here`);
    await checkUpload(band, data.byteLength);
    await storage.writeFile(target, data);
    forgetStorageUsed(band);
}

/** Delete a file of the song folder, and unpin it */
export async function deleteSongFile(band: Band, song: number, path: string): Promise<void> {
    const storage = await bandStorage(band);
    await notFoundAs404(storage.deleteFile(await storagePath(band, song, path)));
    forgetStorageUsed(band);
    await unpinFile(band, song, path);
}

/** Where a path of the song folder is in the band's storage */
async function storagePath(band: Band, song: number, path: string): Promise<string> {
    if (path.split(/[/\\]/).some(segment => segment == '..')) error(400, "path: can't contain ..");
    return pathJoin(await songFolderPath(band, song), path);
}

async function notFoundAs404<T>(promise: Promise<T>): Promise<T> {
    try {
        return await promise;
    } catch (e) {
        if (e instanceof FileNotFoundError) error(404, `Not found in the song folder: ${e.message}`);
        throw e;
    }
}
