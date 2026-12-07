import type { ParsedChartBuilder } from './parsedChartBuilder';
import type { ParsedLine, ParsedMeta, ChordSegment, SectionType } from './parsedChart';

/**
 * ChordPro's syntax (https://www.chordpro.org/chordpro/chordpro-directives/): {directives}, lyrics with [chords] inline,
 * and LRC's timestamps and tags. Charts read ChordPro, .bronto and LRC files with it (src/lib/chart/bronto.ts);
 * OnSong and chords-over-lyrics charts may use it too.
 */

export interface Directive {
    name: string; // long form: "comment", not "c"
    value: string;
    selector?: string; // `{comment-guitar: …}` applies to guitars only
}

const LONG_NAMES: Record<string, string> = {
    t: 'title', st: 'subtitle', c: 'comment', ci: 'comment_italic', cb: 'comment_box',
    soc: 'start_of_chorus', eoc: 'end_of_chorus', sov: 'start_of_verse', eov: 'end_of_verse',
    sob: 'start_of_bridge', eob: 'end_of_bridge', sot: 'start_of_tab', eot: 'end_of_tab',
    sog: 'start_of_grid', eog: 'end_of_grid',
};

/** `{name}`, `{name: value}`, `{name value}` or `{name label="value" …}`; null if the line isn't a directive */
export function parseDirective(line: string): Directive | null {
    const match = /^\s*\{\s*([A-Za-z_]+)(?:-([\w!]+))?\s*:?\s*(.*?)\s*\}\s*$/.exec(line);
    if (!match) return null;
    const [, name, selector, argument] = match;
    return { name: LONG_NAMES[name] ?? name, value: attributeValue(argument, 'label') ?? argument, selector };
}

/** The value of `name="…"` when the argument is in attribute form */
function attributeValue(argument: string, name: string): string | undefined {
    if (!/^\w+\s*=\s*["']/.test(argument)) return undefined;
    const match = new RegExp(`\\b${name}\\s*=\\s*(["'])(.*?)\\1`).exec(argument);
    return match?.[2] ?? '';
}

const SUBTITLE_DIRECTIVES = ['subtitle', 'artist', 'composer', 'lyricist'];
const SECTION_TYPES: Record<string, SectionType> = { verse: 'verse', chorus: 'chorus', bridge: 'bridge', tab: 'tab', grid: 'grid' };
export const COMMENT_STYLES = { comment: 'normal', highlight: 'normal', comment_italic: 'italic', comment_box: 'box' } as const;
// Sections drawn by other programs (music notation, images): left out
const DELEGATED_SECTIONS = ['abc', 'ly', 'svg', 'textblock'];
const GRID_SHAPE = /^(\d+\+)?\d+(x\d+)?(\+\d+)?$/;

/** Whether a directive applies here: `{comment-guitar: …}` is for guitars only, and no instrument or user is configured */
export const appliesHere = (directive: Directive) => !directive.selector || directive.selector.endsWith('!');

/** What a `{start_of_…}` directive opens: its environment and label; null when what it holds is left out */
export function openedSection(directive: Directive): { environment: string, label?: string } | null {
    const environment = directive.name.slice('start_of_'.length);
    if (!appliesHere(directive) || DELEGATED_SECTIONS.includes(environment)) return null;
    const label = GRID_SHAPE.test(directive.value) ? undefined : directive.value; // legacy `{start_of_grid: 1+4x4+1}`
    return { environment, label: label || undefined };
}

/** Apply a metadata directive (title, artist, key…) to `meta`; false if it isn't one */
export function applyMetaDirective(meta: ParsedMeta, { name, value }: Directive): boolean {
    if (name == 'title') meta.title ??= value;
    else if (SUBTITLE_DIRECTIVES.includes(name)) meta.subtitles.push(value);
    else if (name == 'key') meta.key ??= value;
    else if (name == 'capo') meta.capo = value;
    else if (name == 'tempo') meta.tempo = parseFloat(value) || undefined;
    else if (name == 'time') meta.time ??= value;
    else if (name == 'x_bars_per_line') meta.barsPerLine = parseInt(value) || undefined;
    else return false;
    return true;
}

/** Apply a directive to the chart; returns the directive to skip to, when it opens a section we leave out */
export function applyDirective(chart: ParsedChartBuilder, directive: Directive): string | null {
    const { name, value } = directive;
    if (name.startsWith('start_of_')) {
        const section = openedSection(directive);
        if (!section) return name.replace('start_of_', 'end_of_');
        chart.startSection(SECTION_TYPES[section.environment] ?? 'none', section.label);
    } else if (!appliesHere(directive)) {
        // meant for another instrument or user
    } else if (name.startsWith('end_of_')) {
        chart.endSection();
    } else if (name == 'chorus') {
        chart.recallChorus(value);
    } else if (name in COMMENT_STYLES) {
        chart.addLine({ kind: 'comment', text: value, style: COMMENT_STYLES[name as keyof typeof COMMENT_STYLES] });
    } else {
        applyMetaDirective(chart.meta, directive);
    }
    return null;
}

/**
 * A lyrics line with chords in brackets, placed before the syllable: `Swing [D]low, sweet [G]chari[D]ot`. `[*Coda]` is an annotation.
 * A timestamp first, as in LRC, says when the line starts: `[1:02.50]Swing low`.
 */
export function parseBracketedChords(line: string): ParsedLine {
    const timestamp = TIMESTAMP.exec(line);
    const parts = line.slice(timestamp?.[0].length ?? 0).split(/\[([^\]]*)\]/); // lyrics, chord, lyrics, chord, …
    const segments: ChordSegment[] = parts[0] ? [{ lyrics: parts[0] }] : [];
    for (let i = 1; i < parts.length; i += 2) {
        const [mark, lyrics] = [parts[i], parts[i + 1]];
        segments.push(mark.startsWith('*') ? { annotation: mark.slice(1), lyrics } : { chord: mark, lyrics });
    }
    return timestamp ? { kind: 'lyrics', segments, time: Number(timestamp[1]) * 60 + Number(timestamp[2]) } : { kind: 'lyrics', segments };
}

/** `[m:ss.cc]` at the start of a line, and any more after it (LRC repeats a line that way: Brontosound keeps the first) */
const TIMESTAMP = /^\s*\[(\d{1,3}):(\d{1,2}(?:\.\d+)?)\](?:\[\d{1,3}:\d{1,2}(?:\.\d+)?\])*/;
/** LRC's tags, alone on a line: `[ti:Title]`, `[ar:Artist]`, `[length:3:20]`… */
const LRC_TAG = /^\s*\[([a-z#]+):(.*)\]\s*$/;

/** An LRC tag alone on a line (`[ti:Title]`): its name and value; null if the line isn't one */
export function lrcTag(line: string): { name: string, value: string } | null {
    const tag = LRC_TAG.exec(line);
    return tag && { name: tag[1], value: tag[2].trim() };
}

/** Apply an LRC tag line to `meta` (title, artist; the others mean nothing here). False if the line isn't one. */
export function applyLrcTag(meta: ParsedMeta, line: string): boolean {
    const tag = lrcTag(line);
    if (tag?.name == 'ti') meta.title ??= tag.value;
    else if (tag?.name == 'ar') meta.subtitles.push(tag.value);
    return !!tag;
}
