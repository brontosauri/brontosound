import { fileKind } from './fileTypes';
import type { SongFile } from '$lib/api/songbook';

/**
 * An audio file and its chart go together: `<audio>.bronto` next to it, its lines synced with it (docs/songPage.md).
 * `files` are those of the file's folder.
 */

export const isAudio = (file: SongFile) => fileKind(file) == 'audio';

/** The chart synced with an audio file */
export const chartOf = (audio: SongFile, files: SongFile[]): SongFile | null =>
    isAudio(audio) ? files.find(file => file.path == `${audio.path}.bronto`) ?? null : null;

/** The audio file a chart is synced with */
export const audioOf = (chart: SongFile, files: SongFile[]): SongFile | null =>
    files.find(file => isAudio(file) && `${file.path}.bronto` == chart.path) ?? null;
