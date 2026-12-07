import { iRealTimeline, type ChartTimeline } from '$lib/chords/chartTimeline';
import { looksLikeChordsOverLyrics, parseChordsOverLyrics } from '$lib/chords/chordsOverLyrics';
import { parseIRealLinks, type IRealSong } from '$lib/chords/iRealPro';
import { parseOnSong } from '$lib/chords/onSong';
import { readBronto } from '$lib/chart/bronto';
import { inFreeTime, type Chart } from '$lib/chart/chart';
import { timelineOf } from '$lib/chart/chartBars';
import { chartFromParsed } from '$lib/chart/chartFromParsed';
import { fileKind, fileTypeLabel, isWebPage } from './fileTypes';
import { songFileUrl, type SongFile } from './songFile';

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
    return document && 'timeline' in document && document.timeline && document.timeline.bars > 0 ? { ...document, timeline: document.timeline } : null;
}

export async function openDocument(songId: number, file: SongFile): Promise<SongDocument> {
    const typeLabel = fileTypeLabel(file);
    const url = songFileUrl(songId, file);

    switch (fileKind(file)) {
        case 'bronto': return chartDocument(file, typeLabel, readBronto(await fetchText(url)));
        case 'chordpro': case 'lrc': return chartDocument(file, typeLabel, inFreeTime(readBronto(await fetchText(url))));
        case 'onsong': return chartDocument(file, typeLabel, inFreeTime(chartFromParsed(parseOnSong(await fetchText(url)))));
        case 'markdown': return { file, typeLabel, kind: 'markdown', text: await fetchText(url) };
        case 'text': return readTextDocument(file, typeLabel, await fetchText(url));
        case 'pdf': return { file, typeLabel, kind: 'pdf', url };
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
    return chartDocument(file, looksLikeChordsOverLyrics(text) ? 'Chords over lyrics' : typeLabel, inFreeTime(chartFromParsed(parseChordsOverLyrics(text))));
}

async function fetchText(url: string): Promise<string> {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Couldn't open the file: ${response.statusText}`);
    return response.text();
}
