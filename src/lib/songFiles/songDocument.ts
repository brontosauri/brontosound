import { iRealTimeline, type ChartTimeline } from '$lib/chords/chartTimeline';
import { looksLikeChordsOverLyrics, parseChordsOverLyrics } from '$lib/chords/chordsOverLyrics';
import { parseIRealLinks, type IRealSong } from '$lib/chords/iRealPro';
import { parseOnSong } from '$lib/chords/onSong';
import { readBronto } from '$lib/chart/bronto';
import { chartKey, inFreeTime, type Chart } from '$lib/chart/chart';
import { timelineOf } from '$lib/chart/chartBars';
import { chartFromParsed } from '$lib/chart/chartFromParsed';
import { api } from '$lib/api';
import type { SongParams } from '$lib/api/routes';
import type { SongFile } from '$lib/api/songbook';
import { fileKind, fileTypeLabel, isWebPage } from './fileTypes';
import { songFileUrl } from './songFile';

/** A file opened in the viewer, ready to show. Every chart but iReal Pro's is read into a `Chart`. */
export type SongDocument = { file: SongFile, typeLabel: string } & (
    | { kind: 'chart', chart: Chart, timeline: ChartTimeline | null } // none in free time: the chart doesn't say how long a line lasts
    | { kind: 'iReal', song: IRealSong, timeline: ChartTimeline }
    | { kind: 'markdown', text: string }
    | { kind: 'pdf', url: string }
    | { kind: 'download' }
);

/** A chart the player can follow: one with bars */
export function playableChart(document: SongDocument | null): (SongDocument & { timeline: ChartTimeline }) | null {
    if (!document || !('timeline' in document)) return null;
    const { timeline } = document;
    const hasBars = !!timeline && timeline.bars > 0;
    return hasBars ? { ...document, timeline } : null;
}

/** The key a chart says it's in, or its first chord */
export function documentKey(document: SongDocument | null): string | undefined {
    if (document?.kind == 'chart') return chartKey(document.chart);
    if (document?.kind == 'iReal') return document.song.key;
    return undefined;
}

export async function openDocument(song: SongParams, file: SongFile): Promise<SongDocument> {
    const typeLabel = fileTypeLabel(file);
    const text = () => readSongText(song, file);

    switch (fileKind(file)) {
        case 'bronto': return chartDocument(file, typeLabel, readBronto(await text()));
        case 'chordpro': case 'lrc': return chartDocument(file, typeLabel, inFreeTime(readBronto(await text())));
        case 'onsong': return chartDocument(file, typeLabel, inFreeTime(chartFromParsed(parseOnSong(await text()))));
        case 'markdown': return { file, typeLabel, kind: 'markdown', text: await text() };
        case 'text': return readTextDocument(file, typeLabel, await text());
        case 'pdf': return { file, typeLabel, kind: 'pdf', url: songFileUrl(song, file) };
        default: return { file, typeLabel, kind: 'download' };
    }
}

export function chartDocument(file: SongFile, typeLabel: string, chart: Chart): SongDocument {
    return { file, typeLabel, kind: 'chart', chart, timeline: timelineOf(chart) };
}

/** A text file may hold an iReal Pro link, or lyrics, with chords over them or without; a web page without a link is download only */
function readTextDocument(file: SongFile, typeLabel: string, text: string): SongDocument {
    const [iRealSong] = parseIRealLinks(text);
    if (iRealSong) return { file, typeLabel: 'iReal Pro', kind: 'iReal', song: iRealSong, timeline: iRealTimeline(iRealSong) };
    if (isWebPage(file)) return { file, typeLabel, kind: 'download' };
    const label = looksLikeChordsOverLyrics(text) ? 'Chords over lyrics' : typeLabel;
    const chart = chartFromParsed(parseChordsOverLyrics(text));
    return chartDocument(file, label, inFreeTime(chart));
}

/** A text file of the song folder */
export async function readSongText(song: SongParams, file: SongFile): Promise<string> {
    try {
        const response = await api('GET /bands/[band]/songs/[song]/files/[...path]', { params: { ...song, path: file.path } });
        return await response.text();
    } catch (e) {
        throw new Error(`Couldn't open the file: ${(e as Error).message}`);
    }
}
