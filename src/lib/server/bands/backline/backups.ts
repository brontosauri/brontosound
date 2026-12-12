import { z } from 'zod';
import { BandStorage, type Band } from '$lib/db/entities/band';
import type { User } from '$lib/db/entities/user';
import { BackupManifest, type Backup, type ProjectBackup } from '$lib/api/backline';
import { pathJoin } from '$lib/urls';
import { bandStorage } from '../../files/bandStorage';
import { FileNotFoundError, type PersistedStorage } from '../../files/storage';
import { checkUpload, forgetStorageUsed, herdStorage } from '../../herd/quotas';

// Members' backups of their Backline projects (docs/backline.md), in `Backline/<handle>/<project>/` of the band's folder,
// beside its songs folder and counted in its storage. Backline sends the files, then the manifest saying what went up.

/** The band's folder of backups, a folder per member */
export const BACKUPS = 'Backline';

/** The manifest, in the backup's folder: hidden, so no file of the project can be it */
const MANIFEST = '.backup.json';

const StoredManifest = BackupManifest.extend({ at: z.iso.datetime() });
type StoredManifest = z.infer<typeof StoredManifest>;

const ownerFolder = (user: User) => user.handle ?? `user-${user.id}`;

const backupFolder = (user: User, project: string) => pathJoin(BACKUPS, ownerFolder(user), project);

/** The backup's manifest as last written; null before, or when it isn't one (Backline then sends every file again) */
async function readManifest(storage: PersistedStorage, folder: string): Promise<StoredManifest | null> {
    const text = await storage.readTextFileContent(pathJoin(folder, MANIFEST)).catch(problem => {
        if (problem instanceof FileNotFoundError) return null;
        throw problem;
    });
    if (text === null) return null;
    try {
        return StoredManifest.parse(JSON.parse(text));
    } catch {
        return null;
    }
}

/** The caller's backup of `project`, and the room the band's storage has: none counted on its own storage */
export async function findBackup(band: Band, user: User, project: string): Promise<ProjectBackup> {
    const manifest = await readManifest(await bandStorage(band), backupFolder(user, project));
    const room = band.storage == BandStorage.HERD ? await herdStorage(band) : null;
    return { files: manifest?.files ?? {}, at: manifest?.at ?? null, room };
}

export async function saveManifest(band: Band, user: User, project: string, { files }: BackupManifest): Promise<void> {
    const manifest: StoredManifest = { files, at: new Date().toISOString() };
    await (await bandStorage(band)).writeTextFile(JSON.stringify(manifest), pathJoin(backupFolder(user, project), MANIFEST));
    forgetBackups(band);
}

export async function writeBackupFile(band: Band, user: User, project: string, path: string, data: Uint8Array): Promise<void> {
    await checkUpload(band, data.byteLength);
    await (await bandStorage(band)).writeFile(pathJoin(backupFolder(user, project), path), data);
    forgetStorageUsed(band);
}

/** Deletes a file of the backup; one already gone is fine */
export async function deleteBackupFile(band: Band, user: User, project: string, path: string): Promise<void> {
    const storage = await bandStorage(band);
    await storage.deleteFile(pathJoin(backupFolder(user, project), path)).catch(problem => {
        if (!(problem instanceof FileNotFoundError)) throw problem;
    });
    forgetStorageUsed(band);
}

// Backups listed per band, kept for a while: the band's Backline page asks every few seconds
const LISTED_MS = 30_000;
const listed = new Map<number, { backups: Backup[], at: number }>();

const forgetBackups = (band: Band) => listed.delete(band.id);

/** Every member's backups, newest first */
export async function listBackups(band: Band): Promise<Backup[]> {
    const known = listed.get(band.id);
    if (known && Date.now() - known.at < LISTED_MS) return known.backups;
    const backups = await readBackups(await bandStorage(band));
    listed.set(band.id, { backups, at: Date.now() });
    return backups;
}

async function readBackups(storage: PersistedStorage): Promise<Backup[]> {
    const backups: Backup[] = [];
    for (const owner of await foldersIn(storage, BACKUPS)) {
        for (const project of await foldersIn(storage, pathJoin(BACKUPS, owner))) {
            const manifest = await readManifest(storage, pathJoin(BACKUPS, owner, project));
            const sizes = Object.values(manifest?.files ?? {}).map(file => file.size);
            const bytes = sizes.reduce((sum, size) => sum + size, 0);
            backups.push({ owner, project, bytes, at: manifest?.at ?? null });
        }
    }
    const time = (backup: Backup) => backup.at ? Date.parse(backup.at) : 0;
    return backups.sort((a, b) => time(b) - time(a));
}

async function foldersIn(storage: PersistedStorage, path: string): Promise<string[]> {
    const entries = await storage.listFolder(path).catch(problem => {
        if (problem instanceof FileNotFoundError) return [];
        throw problem;
    });
    return entries.filter(entry => entry.isFolder).map(entry => entry.name);
}
