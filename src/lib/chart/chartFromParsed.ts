import { sectionName, type ParsedLine, type ParsedMeta, type ParsedSection, type ParsedChart, type GridRow } from '$lib/chords/parsedChart';
import { DEFAULT_TIME, newLine, type MetaField, type Chart, type ChartLine } from './chart';

const metaLine = (field: MetaField, value: string) => newLine(value, [], field);

/**
 * An OnSong or chords-over-lyrics chart, as parsed, as a `Chart`: its metadata lines first, then sections (chorus recalls are one),
 * comments, and grid rows as bars.
 */
export function chartFromParsed(parsed: ParsedChart): Chart {
    const { title, subtitles, key, capo } = parsed.meta;
    const meta = [
        ...title ? [metaLine('title', title)] : [],
        ...subtitles.map(subtitle => metaLine('subtitle', subtitle)),
        ...key ? [metaLine('key', key)] : [],
        ...capo ? [metaLine('capo', capo)] : [],
    ];
    return chartWith(parsed.meta, [...meta, ...linesFromParsed(parsed)]);
}

/** A chart with these lines; it counts bars when the chart gives both its time and tempo */
export function chartWith(meta: ParsedMeta, lines: ChartLine[]): Chart {
    const { time, tempo, barsPerLine } = meta;
    const [beatsPerBar, beatUnit] = (time ?? '').split('/').map(n => parseInt(n));
    return {
        time: beatsPerBar && tempo ? 'bars' : 'free',
        beatsPerBar: beatsPerBar || DEFAULT_TIME.beatsPerBar,
        beatUnit: beatUnit || DEFAULT_TIME.beatUnit,
        tempo: tempo || DEFAULT_TIME.tempo,
        barsPerLine: barsPerLine || DEFAULT_TIME.barsPerLine,
        lines: lines.length > 0 ? lines : [newLine()],
    };
}

export function linesFromParsed(parsed: ParsedChart): ChartLine[] {
    return parsed.sections.flatMap((section, i) => {
        const heading = headingOf(section);
        const lines = section.lines.map(chartLine);
        if (heading) return [newLine(heading, [], 'section'), ...lines];
        // Sections without a name are paragraphs: a blank line keeps them apart
        if (i > 0) return [newLine(), ...lines];
        return lines;
    });
}

function headingOf(section: ParsedSection): string | undefined {
    if (section.recalled) return section.label ?? sectionName(section.recalled);
    if (section.type == 'tab' || section.type == 'grid') return section.label;
    return sectionName(section) || undefined;
}

export function chartLine(line: ParsedLine): ChartLine {
    switch (line.kind) {
        case 'lyrics': {
            let text = '';
            const chords: { at: number, name: string }[] = [];
            for (const segment of line.segments) {
                const name = segment.annotation !== undefined ? `*${segment.annotation}` : segment.chord;
                if (name) {
                    if (chords.at(-1)?.at == text.length) text += ' '; // `[G][C]`: one chord per letter
                    chords.push({ at: text.length, name });
                }
                text += segment.lyrics;
            }
            return newLine(text, chords, 'lyrics', line.time ?? null);
        }
        case 'comment': return newLine(line.text, [], 'comment');
        case 'tab': return newLine(line.text);
        case 'grid': return gridLine(line.row);
        case 'space': return newLine();
    }
}

/** `| G . . . | D7 . . . |` as `|[G] |[D7] `: a bar line, then a space for each chord to sit on */
export function gridLine(row: GridRow): ChartLine {
    let text = '';
    const chords: { at: number, name: string }[] = [];
    for (const bar of row.bars) {
        text += '|';
        const names = bar.cells.filter(cell => cell && cell != '/');
        for (const name of names) {
            chords.push({ at: text.length, name });
            text += ' ';
        }
        if (names.length == 0) text += ' ';
    }
    return newLine(text, chords);
}
