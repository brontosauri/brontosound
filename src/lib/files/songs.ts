import type { Song } from "../api/songbook";

/**
 * Match Songbook songs with the folders of the songs folder, by name:
 * `existing` songs have a folder, `deleted` songs lost theirs, `newFolders` have no song yet.
 */
export function reconcileSongs<S extends Pick<Song, 'folder'>>(songs: S[], folders: string[]) {
    const folderNames = new Set(folders);
    const songFolders = new Set(songs.map(song => song.folder));
    return {
        existing: songs.filter(song => folderNames.has(song.folder)),
        deleted: songs.filter(song => !folderNames.has(song.folder)),
        newFolders: folders.filter(folder => !songFolders.has(folder)),
    };
}
