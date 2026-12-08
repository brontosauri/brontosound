/**
 * A chart: a song's lyrics with chords over their letters, its sections, comments, title and such, and optionally its bars.
 * Every format but iReal Pro is read into one, to draw and edit; a .bronto file is one as written (docs/bronto.md).
 */
export interface Chart {
    time: 'free' | 'bars'; // in bars, `|` in a line is a bar line and lines are counted in bars
    beatsPerBar: number;
    beatUnit: number; // 4: beats are quarter notes; 8 in 6/8
    tempo: number; // beats per minute
    barsPerLine: number; // bars in a line without bar lines
    lines: ChartLine[];
}

/** What a line is: lyrics (with chords, and bars), a section's name ("Verse 2"), a comment, or the song's title, key…, which `text` is */
export type LineKind = 'lyrics' | 'section' | 'comment' | MetaField;

/** What a metadata line says: `{title: …}` in the file, "Title: …" typed in the editor */
export type MetaField = 'title' | 'subtitle' | 'artist' | 'key' | 'capo';
export const META_FIELDS: MetaField[] = ['title', 'subtitle', 'artist', 'key', 'capo'];
export const metaLabel = (field: MetaField) => field[0].toUpperCase() + field.slice(1);

export interface ChartLine {
    id: number; // for drawing; never saved
    text: string; // "|" is a bar line
    chords: ChartChord[]; // in order, at most one per letter
    kind: LineKind;
    time: number | null; // where the line starts in the recording, in seconds
}

/** A chord sits on the letter at `at`; `at == text.length` is after the last one. On a bar line, it's played just before it. */
export interface ChartChord {
    id: number;
    at: number;
    name: string; // "*Coda" is an annotation, as in ChordPro
}

/** A place between letters: before `text[ch]` of `lines[line]` */
export interface ChartPos {
    line: number;
    ch: number;
}

let lastId = 0;
export const newId = () => ++lastId;

export const DEFAULT_TIME = { beatsPerBar: 4, beatUnit: 4, tempo: 120, barsPerLine: 2 };

export function newLine(text = '', chords: { at: number, name: string }[] = [], kind: LineKind = 'lyrics', time: number | null = null): ChartLine {
    return { id: newId(), text, chords: chords.map(chord => ({ id: newId(), at: chord.at, name: chord.name })), kind, time };
}

/** Only .bronto charts count bars: other formats don't say where they are */
export const inFreeTime = (chart: Chart): Chart => ({ ...chart, time: 'free' });

export const emptyChart = (): Chart => ({ time: 'free', ...DEFAULT_TIME, lines: [newLine()] });

/** Lyrics have a lane for chords; the other lines don't */
export const hasLane = (line: ChartLine) => line.kind == 'lyrics';
export function metaField(line: ChartLine): MetaField | null {
    const isMeta = (META_FIELDS as string[]).includes(line.kind);
    return isMeta ? line.kind as MetaField : null;
}
export const isBlank = (line: ChartLine) => hasLane(line) && !line.text.trim() && line.chords.length == 0;
/** A line that is sung or played: lyrics or chords */
export const isPlayed = (line: ChartLine) => hasLane(line) && !isBlank(line);
export const metaOf = (chart: Chart, field: MetaField) => chart.lines.find(line => line.kind == field)?.text.trim() || undefined;
export const isAnnotation = (name: string) => name.startsWith('*');

/** The chart's key, or its first chord when it doesn't say: used to spell transposed chords */
export const chartKey = (chart: Chart): string | undefined =>
    metaOf(chart, 'key') ?? chart.lines.flatMap(line => line.chords).find(chord => !isAnnotation(chord.name))?.name;

/** The chords used, in the order they first appear */
export function chartChords(chart: Chart): string[] {
    const names = chart.lines.flatMap(line => line.chords.map(chord => chord.name));
    return [...new Set(names.filter(name => !isAnnotation(name)))];
}
