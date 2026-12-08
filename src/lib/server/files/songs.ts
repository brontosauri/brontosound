import { error } from '@sveltejs/kit';
import { In } from 'typeorm';
import TypeOrm from '$lib/db';
import type { Band } from '$lib/db/entities/band';
import { Song as SongRow, SongFolder, SongTag } from '$lib/db/entities/song';
import type { NewSong, Pins, Song, SongChanges, SongsFolder } from '$lib/api/songbook';
import { pathJoin } from '$lib/urls';
import { bandStorage, songsFolderOf } from './bandStorage';
import { isFolderName } from './storage';

// The band's Songbook: its songs, each with its folder in the band's songs folder. The API's endpoints and the
// Songbook's pages share these; another band's songs don't exist (404).

export async function listSongs(band: Band): Promise<Song[]> {
    const rows = await (await TypeOrm.getRepository(SongRow)).find({ where: { band: { id: band.id } }, relations: { tags: true }, order: { id: 'ASC' } });
    return rows.map(songOf);
}

export async function findSong(band: Band, id: number): Promise<Song> {
    return songOf(await findRow(band, id));
}

/** A new song, with its folder: a new one, or one of the songs folder that no song has */
export async function createSong(band: Band, { title, artist, folder = title.replace(/[/\\]/g, '-') }: NewSong): Promise<Song> {
    if (!isFolderName(folder)) error(400, "folder: can't contain / or \\, or be . or ..");
    const songs = await TypeOrm.getRepository(SongRow);
    if (await songs.existsBy({ band: { id: band.id }, storedDirName: folder })) error(409, `The folder ${folder} is another song's`);
    await makeFolder(band, folder);
    const { id } = await songs.save({ band: { id: band.id }, title, artist, storedDirName: folder });
    return findSong(band, id);
}

export async function changeSong(band: Band, id: number, changes: SongChanges): Promise<Song> {
    const row = await findRow(band, id);
    if (Object.keys(changes).length) await (await TypeOrm.getRepository(SongRow)).update(row.id, changes);
    return findSong(band, id);
}

/** Remove the song, with its tags and pins; its folder stays */
export async function removeSong(band: Band, id: number): Promise<void> {
    await (await TypeOrm.getRepository(SongRow)).remove(await findRow(band, id));
}

export async function makeSongFolder(band: Band, id: number): Promise<void> {
    await makeFolder(band, (await findRow(band, id)).storedDirName);
}

/** Where the song's folder is, in the band's folder */
export async function songFolderPath(band: Band, id: number): Promise<string> {
    return pathJoin(songsFolderOf(band), (await findRow(band, id)).storedDirName);
}

/** Set the song's tags, by name: the band's, made if new */
export async function setTags(band: Band, id: number, names: string[]): Promise<string[]> {
    const row = await findRow(band, id);
    const tags = await bandTags(band, [...new Set(names)]);
    await (await TypeOrm.getRepository(SongRow)).save({ id: row.id, tags });
    return tags.map(tag => tag.name);
}

export async function setPins(band: Band, id: number, pins: Pins): Promise<Pins> {
    const row = await findRow(band, id);
    await (await TypeOrm.getRepository(SongRow)).update(row.id, { pinnedDocument: pins.document, pinnedAudio: pins.audio });
    return pins;
}

/** Unpin a file of the song folder, if it's pinned */
export async function unpinFile(band: Band, id: number, path: string): Promise<void> {
    const row = await findRow(band, id);
    const unpinned = (pin: string | null) => pin == path ? null : pin;
    await (await TypeOrm.getRepository(SongRow)).update(row.id, { pinnedDocument: unpinned(row.pinnedDocument), pinnedAudio: unpinned(row.pinnedAudio) });
}

/** The songs folder, as last listed */
export async function listedSongsFolder(band: Band): Promise<SongsFolder> {
    const folders = await (await TypeOrm.getRepository(SongFolder)).findBy({ band: { id: band.id } });
    return songsFolderWith(band, folders.map(folder => folder.name), folders[0]?.syncDate ?? null);
}

/** List the songs folder again (making it if missing), and keep the listing: the Songbook matches songs to its folders */
export async function syncSongsFolder(band: Band): Promise<SongsFolder> {
    const storage = await bandStorage(band);
    await storage.createDirectory(songsFolderOf(band));
    const names = (await storage.listFolder(songsFolderOf(band))).filter(entry => entry.isFolder).map(entry => entry.name);
    const syncDate = new Date();
    await (await TypeOrm.getDb()).transaction(async manager => {
        await manager.delete(SongFolder, { band: { id: band.id } });
        await manager.save(names.map(name => Object.assign(new SongFolder(), { name, syncDate, band: { id: band.id } })));
    });
    return songsFolderWith(band, names, syncDate);
}

function songsFolderWith(band: Band, folders: string[], synced: Date | null): SongsFolder {
    return { path: songsFolderOf(band), folders, synced: synced?.toISOString() ?? null };
}

async function findRow(band: Band, id: number): Promise<SongRow> {
    const songs = await TypeOrm.getRepository(SongRow);
    const row = Number.isInteger(id) ? await songs.findOne({ where: { id, band: { id: band.id } }, relations: { tags: true } }) : null;
    if (!row) error(404, 'No such song');
    return row;
}

function songOf(row: SongRow): Song {
    return {
        id: row.id,
        title: row.title,
        artist: row.artist,
        folder: row.storedDirName,
        tags: row.tags.map(tag => tag.name),
        pins: { document: row.pinnedDocument, audio: row.pinnedAudio },
        added: row.creationDate.toISOString(),
    };
}

async function makeFolder(band: Band, folder: string): Promise<void> {
    await (await bandStorage(band)).createDirectory(pathJoin(songsFolderOf(band), folder));
}

/** The band's tags with these names, made if new */
async function bandTags(band: Band, names: string[]): Promise<SongTag[]> {
    if (!names.length) return [];
    const tags = await TypeOrm.getRepository(SongTag);
    // orIgnore: tags the band already has. updateEntity(false): TypeORM would guess ids for ignored rows too
    await tags.createQueryBuilder()
        .insert()
        .values(names.map(name => ({ name, band: { id: band.id } })))
        .orIgnore()
        .updateEntity(false)
        .execute();
    const found = await tags.findBy({ band: { id: band.id }, name: In(names) });
    return names.map(name => found.find(tag => tag.name == name)).filter(tag => tag !== undefined);
}
