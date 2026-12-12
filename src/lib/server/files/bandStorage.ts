import { rm } from 'fs/promises';
import path from 'path';
import TypeOrm from '$lib/db';
import { Band, BandStorage } from '$lib/db/entities/band';
import { filesRoot } from '../config';
import { herdSettings } from '../herd/herdSettings';
import { assertInside, FilesystemStorage, WebdavStorage, type PersistedStorage } from './storage';

// A band's files are in its folder, a folder per kind of file: on herd storage `data/files/<herd storage folder>/<handle>`,
// on its own WebDAV the folder of the server's address

/** The band's folder of herd storage, on this server */
export const herdFolderPath = (band: Band) => path.join(filesRoot, band.herdFolder);

/** On the band's own server: files can change there behind Brontosound's back, unlike herd storage */
export const hasExternalStorage = (band: Band) => band.storage == BandStorage.WEBDAV;

/** The band's songs folder, in its folder: on WebDAV the one owners name */
export function songsFolderOf(band: Band): string {
    return band.storage == BandStorage.WEBDAV ? band.webdavSongsFolder ?? 'Songs' : 'Songs';
}

/** The band's file storage: paths are relative to its folder, and can't leave it */
export async function bandStorage(band: Band): Promise<PersistedStorage> {
    if (band.storage == BandStorage.WEBDAV) {
        const { webdavPassword } = await (await TypeOrm.getRepository(Band)).createQueryBuilder('band')
            .addSelect('band.webdavPassword')
            .where('band.id = :id', { id: band.id })
            .getOneOrFail();
        return new WebdavStorage(band.webdavServer ?? '', band.webdavUsername ?? '', webdavPassword ?? '',
            herdSettings().webdavConcurrentConnections);
    }
    return new FilesystemStorage(herdFolderPath(band));
}

/** Empties and removes the band's folder of herd storage */
export async function removeHerdFolder(band: Band): Promise<void> {
    const root = path.resolve(filesRoot), folder = path.resolve(herdFolderPath(band));
    assertInside(root, folder, path);
    if (folder !== root) {
        await rm(folder, { recursive: true, force: true });
    }
}
