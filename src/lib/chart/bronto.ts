import type { ParsedMeta } from '$lib/chords/parsedChart';
import { appliesHere, applyMetaDirective, COMMENT_STYLES, lrcTag, openedSection, parseBracketedChords, parseDirective, type Directive } from '$lib/chords/chordPro';
import { parseGridLine } from '$lib/chords/chordProGrid';
import { metaField, newLine, type LineKind, type MetaField, type Chart, type ChartLine } from './chart';
import { gridLine, chartLine, chartWith } from './chartFromParsed';

/**
 * A .bronto file as a `Chart` (docs/bronto.md). .bronto is ChordPro with bar lines, LRC's timestamps and `{x_section}`,
 * so this reads ChordPro and LRC files too. Lines are kept as written, blank ones included, and so is what
 * a chart shows of the rest: metadata, sections, comments, time. Anything else is left out.
 */
export function readBronto(text: string): Chart {
    const meta: ParsedMeta = { subtitles: [] };
    const lines: ChartLine[] = [];
    let environment = ''; // the section we're in: grid and tab lines are read their way
    let skipUntil: string | null = null; // the directive that ends a section we leave out

    for (const source of text.split(/\r?\n/)) {
        const directive = parseDirective(source);
        if (skipUntil) {
            if (directive?.name == skipUntil) skipUntil = null;
        } else if (directive?.name.startsWith('start_of_')) {
            const section = openedSection(directive);
            if (!section) skipUntil = directive.name.replace('start_of_', 'end_of_');
            else environment = section.environment;
            const name = section && (section.label ?? SECTION_NAMES[section.environment]);
            if (name) lines.push(newLine(name, [], 'section'));
        } else if (directive && appliesHere(directive)) {
            if (directive.name.startsWith('end_of_')) environment = '';
            const kind = kindOf(directive);
            if (kind) lines.push(newLine(kind == 'section' ? directive.value || 'Chorus' : directive.value, [], kind));
            else applyMetaDirective(meta, directive); // time and tempo
        } else if (directive) {
            // meant for another instrument or user
        } else if (lrcTag(source)) {
            const { name, value } = lrcTag(source)!;
            if (name == 'ti' || name == 'ar') lines.push(newLine(value, [], name == 'ti' ? 'title' : 'artist'));
        } else if (!source.trimStart().startsWith('#')) { // "#" lines are notes for whoever edits the file
            lines.push(contentLine(source, environment));
        }
    }
    return chartWith(meta, trimBlankLines(lines));
}

const SECTION_NAMES: Record<string, string> = { verse: 'Verse', chorus: 'Chorus', bridge: 'Bridge' };
const META_DIRECTIVES: Record<string, MetaField> = { title: 'title', subtitle: 'subtitle', artist: 'artist', composer: 'subtitle', lyricist: 'subtitle', key: 'key', capo: 'capo' };

/** The line a directive is: a section (a chorus recall is one), a comment, metadata; null for the others */
function kindOf({ name }: Directive): LineKind | null {
    if (name == 'x_section' || name == 'chorus') return 'section';
    if (name in COMMENT_STYLES) return 'comment';
    return META_DIRECTIVES[name] ?? null;
}

function contentLine(source: string, environment: string): ChartLine {
    if (source.trim() == '') return newLine();
    if (environment == 'tab') return newLine(source);
    if (environment == 'grid') {
        const line = parseGridLine(source);
        return line.kind == 'grid' ? gridLine(line.row) : newLine(source.trim(), [], 'comment');
    }
    return chartLine(parseBracketedChords(source));
}

/** Without blank lines at the start and end, or between the first metadata and the rest: they're the file's, not the chart's */
function trimBlankLines(lines: ChartLine[]): ChartLine[] {
    const isEmpty = (line: ChartLine) => line.kind == 'lyrics' && line.text.trim() == '' && line.chords.length == 0 && line.time === null;
    let head = 0;
    while (head < lines.length && metaField(lines[head])) head++;
    let start = head, end = lines.length;
    while (start < end && isEmpty(lines[start])) start++;
    while (end > start && isEmpty(lines[end - 1])) end--;
    return [...lines.slice(0, head), ...lines.slice(start, end)];
}

/** A chart as a .bronto file: its first metadata lines, its time, then the rest */
export function writeBronto(chart: Chart): string {
    const metaLines = chart.lines.findIndex(line => !metaField(line));
    const [first, rest] = metaLines < 0 ? [chart.lines, []] : [chart.lines.slice(0, metaLines), chart.lines.slice(metaLines)];
    const head = [
        ...writeLines(first),
        ...chart.time == 'bars'
            ? [`{time: ${chart.beatsPerBar}/${chart.beatUnit}}`, `{tempo: ${chart.tempo}}`, `{x_bars_per_line: ${chart.barsPerLine}}`]
            : [],
    ];
    return [...head, ...head.length ? [''] : [], ...writeLines(rest)].join('\n') + '\n';
}

/** Lines as .bronto: lyrics as ChordPro, the others as directives (left out while they're empty) */
export const writeLines = (lines: ChartLine[]): string[] => lines.flatMap(line => {
    if (line.kind == 'lyrics') return [writeLine(line)];
    const directive = line.kind == 'section' ? 'x_section' : line.kind;
    return line.text.trim() ? [`{${directive}: ${line.text.trim()}}`] : [];
});

/** `[0:12.40]Oh when the |[G]saints go |marching |in |` */
function writeLine(line: ChartLine): string {
    let out = line.time === null ? '' : `[${formatTime(line.time)}]`;
    let from = 0;
    for (const chord of line.chords) {
        out += line.text.slice(from, chord.at) + `[${chord.name}]`;
        from = chord.at;
    }
    return (out + line.text.slice(from)).trimEnd();
}

/** `m:ss.cc`, as in LRC */
function formatTime(seconds: number): string {
    const centiseconds = Math.round(seconds * 100);
    return `${Math.floor(centiseconds / 6000)}:${(centiseconds % 6000 / 100).toFixed(2).padStart(5, '0')}`;
}
