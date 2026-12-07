/**
 * A chart as the OnSong and chords-over-lyrics parsers read it, in sections, before it becomes a `Chart` (src/lib/chart/),
 * which the song page draws and edits. iReal Pro charts are bar grids and have their own model, in iRealPro.ts.
 */
export interface ParsedChart {
    meta: ParsedMeta;
    sections: ParsedSection[];
}

export interface ParsedMeta {
    title?: string;
    subtitles: string[]; // subtitle, artist, composer… in the order found
    key?: string;
    capo?: string;
    tempo?: number; // bpm
    time?: string; // "4/4"
    barsPerLine?: number; // .bronto's `{x_bars_per_line}`
}

/** How a section renders: chorus is set apart, tab is monospace, grid is a bar grid */
export type SectionType = 'verse' | 'chorus' | 'bridge' | 'tab' | 'grid' | 'none';

export interface ParsedSection {
    type: SectionType;
    label?: string;
    lines: ParsedLine[];
    /** For a chorus recall (`{chorus}`): the chorus played again here, shown by its label only */
    recalled?: ParsedSection;
}

export type ParsedLine =
    | { kind: 'lyrics', segments: ChordSegment[], time?: number } // a chords-only line has empty lyrics; `time`: an LRC timestamp, in seconds
    | { kind: 'comment', text: string, style: 'normal' | 'italic' | 'box' }
    | { kind: 'tab', text: string }
    | { kind: 'grid', row: GridRow }
    | { kind: 'space' }; // a blank line inside a section

/** A chord (or an annotation such as "Coda") and the lyrics sung from it */
export interface ChordSegment {
    chord?: string;
    annotation?: string;
    lyrics: string;
}

/** A ChordPro grid line: `Intro | G . . . | D7 . . . :| x2` */
export interface GridRow {
    margin?: string; // text before the first bar line
    comment?: string; // text after the last bar line
    bars: GridBar[];
    barLines: BarLine[]; // barLines[i] opens bars[i]; the last one closes the row
}

export interface GridBar {
    cells: string[]; // a chord, "/" (play the chord again), "%" (repeat the bar) or "" (empty beat)
}

export interface BarLine {
    style: 'single' | 'double' | 'end';
    repeatStart?: boolean;
    repeatEnd?: boolean;
    volta?: string; // ending number, written on the bar line that opens it
}

const SECTION_NAMES: Record<SectionType, string> = {
    verse: 'Verse', chorus: 'Chorus', bridge: 'Bridge', tab: 'Tab', grid: 'Grid', none: '',
};

export const sectionName = (section: ParsedSection): string => section.label ?? SECTION_NAMES[section.type];
