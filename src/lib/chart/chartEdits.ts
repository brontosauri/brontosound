import { hasLane, META_FIELDS, metaField, metaLabel, newId, newLine, type LineKind, type MetaField, type ChartChord, type ChartLine, type ChartPos } from './chart';

/**
 * Editing a chart's lines, as the editor does it. Each function returns new lines and leaves the ones it's given alone.
 * Chords sit on letters: they move with the text around them and go with the letter they sit on.
 */

/** Lines as copied: chords without ids */
export interface ClipLine {
    text: string;
    chords: { at: number, name: string }[];
    kind: LineKind;
    time: number | null;
}

export const comparePos = (a: ChartPos, b: ChartPos) => a.line - b.line || a.ch - b.ch;
export const samePos = (a: ChartPos | null, b: ChartPos | null) => !!a && !!b && comparePos(a, b) == 0;

/** The lines with line `i` replaced */
const replaced = (lines: ChartLine[], i: number, line: ChartLine) => lines.map((l, j) => j == i ? line : l);
const shifted = (chords: ChartChord[], by: number) => chords.map(chord => ({ ...chord, at: chord.at + by }));
const withIds = (chords: { at: number, name: string }[], by = 0): ChartChord[] => chords.map(chord => ({ id: newId(), at: chord.at + by, name: chord.name }));

/** Where a chord put on a bar line goes: the letter after it (a chord written on a bar line, `[C]|`, is played just before it) */
export function offBarLine(text: string, at: number): number {
    while (at < text.length && text[at] == '|') at++;
    return at;
}

/** The line kept tidy: chords in order, one per letter, none past the end */
export function tidyLine(line: ChartLine): ChartLine {
    const byLetter = new Map<number, ChartChord>();
    for (const chord of line.chords) {
        const at = Math.min(Math.max(chord.at, 0), line.text.length);
        byLetter.set(at, { ...chord, at });
    }
    const chords = [...byLetter.values()].sort((a, b) => a.at - b.at);
    const sameAsBefore = (chord: ChartChord, i: number) => chord.at == line.chords[i].at && chord.id == line.chords[i].id;
    const unchanged = chords.length == line.chords.length && chords.every(sameAsBefore);
    return unchanged ? line : { ...line, chords };
}

/** Remove the text from `a` to `b`, joining their lines */
export function deleteRange(lines: ChartLine[], a: ChartPos, b: ChartPos): ChartLine[] {
    const out = [...lines];
    const first = out[a.line];
    const last = out[b.line];
    const fromLast = a.ch == 0 && a.line != b.line; // whole lines removed: the last one keeps its kind and time
    const before = first.chords.filter(chord => chord.at < a.ch);
    const after = last.chords.filter(chord => chord.at >= b.ch);
    const joined: ChartLine = {
        ...first,
        text: first.text.slice(0, a.ch) + last.text.slice(b.ch),
        chords: [...before, ...shifted(after, a.ch - b.ch)],
        kind: fromLast ? last.kind : first.kind,
        time: fromLast ? last.time : first.time,
    };
    out.splice(a.line, b.line - a.line + 1, tidyLine(joined));
    return out;
}

/** Type `text` at `at`. Right after `[G]` is typed, what follows goes under the chord: `keepChord` stays put. */
export function insertText(lines: ChartLine[], at: ChartPos, text: string, keepChord?: number): ChartLine[] {
    const line = lines[at.line];
    const movesOn = (chord: ChartChord) => chord.at >= at.ch && chord.id != keepChord;
    return replaced(lines, at.line, {
        ...line,
        text: line.text.slice(0, at.ch) + text + line.text.slice(at.ch),
        chords: line.chords.map(chord => movesOn(chord) ? { ...chord, at: chord.at + text.length } : chord),
    });
}

/** Enter: at the start of a line it opens one above, at the end one below, elsewhere it splits the line */
export function splitLine(lines: ChartLine[], at: ChartPos): ChartLine[] {
    const out = [...lines];
    const line = out[at.line];
    if (at.ch == 0 && line.text) {
        out.splice(at.line, 0, newLine());
    } else if (at.ch >= line.text.length) {
        out.splice(at.line + 1, 0, newLine());
    } else {
        const head = { ...line, text: line.text.slice(0, at.ch), chords: line.chords.filter(chord => chord.at < at.ch) };
        const tailKind = metaField(line) ? 'lyrics' : line.kind;
        const tailChords = shifted(line.chords.filter(chord => chord.at >= at.ch), -at.ch);
        const tail = { ...newLine(line.text.slice(at.ch), [], tailKind), chords: tailChords };
        out.splice(at.line, 1, head, tail);
    }
    return out;
}

/** Paste lines at `at`: the first joins the text before it, the last the text after it. Returns where the caret goes. */
export function insertLines(lines: ChartLine[], at: ChartPos, clip: ClipLine[]): { lines: ChartLine[], caret: ChartPos } {
    const out = [...lines];
    const line = { ...lines[at.line] };
    out[at.line] = line;
    const head = { text: line.text.slice(0, at.ch), chords: line.chords.filter(chord => chord.at < at.ch) };
    const tail = { text: line.text.slice(at.ch), chords: shifted(line.chords.filter(chord => chord.at >= at.ch), -at.ch) };

    if (clip.length == 1) {
        const [only] = clip;
        line.text = head.text + only.text + tail.text;
        line.chords = [...head.chords, ...withIds(only.chords, at.ch), ...shifted(tail.chords, at.ch + only.text.length)];
        if (only.chords.length) line.kind = 'lyrics';
        out[at.line] = tidyLine(line);
        return { lines: out, caret: { line: at.line, ch: at.ch + only.text.length } };
    }

    const first = clip[0];
    const last = clip.at(-1)!;
    const wasEmpty = !line.text && line.chords.length == 0;
    line.text = head.text + first.text;
    line.chords = [...head.chords, ...withIds(first.chords, head.text.length)];
    if (wasEmpty) {
        line.kind = first.kind;
        line.time = first.time ?? line.time;
    }
    const middle = clip.slice(1, -1).map(fromClip);
    const end = { ...fromClip(last), text: last.text + tail.text, kind: tail.text ? 'lyrics' : last.kind };
    end.chords = [...end.chords, ...shifted(tail.chords, last.text.length)];
    out.splice(at.line, 1, tidyLine(line), ...middle, tidyLine(end));
    return { lines: out, caret: { line: at.line + clip.length - 1, ch: last.text.length } };
}

const fromClip = (clip: ClipLine): ChartLine => ({ id: newId(), text: clip.text, chords: withIds(clip.chords), kind: clip.kind, time: clip.time });

/** The lines from `a` to `b`, as copied. A line copied whole keeps its kind, part of one is words; times stay behind. */
export function clipOf(lines: ChartLine[], a: ChartPos, b: ChartPos): ClipLine[] {
    const clip: ClipLine[] = [];
    for (let i = a.line; i <= b.line; i++) {
        const line = lines[i];
        const from = i == a.line ? a.ch : 0;
        const to = i == b.line ? b.ch : line.text.length;
        const whole = from == 0 && to >= line.text.length;
        const copied = (chord: ChartChord) => chord.at >= from && (chord.at < to || (whole && chord.at == to));
        clip.push({
            text: line.text.slice(from, to),
            chords: line.chords.filter(copied).map(chord => ({ at: chord.at - from, name: chord.name })),
            kind: whole ? line.kind : 'lyrics',
            time: null,
        });
    }
    return clip;
}

/**
 * Paste chords only: each copied line with chords or words gives its chords to the next line with words, in order,
 * at the same share of the line, moved to the nearest word. A first guess, to drag into place.
 */
export function chordsOnto(lines: ChartLine[], targets: number[], clip: ClipLine[]): ChartLine[] {
    const sources = clip.filter(line => line.kind == 'lyrics' && (line.chords.length || line.text.trim()));
    const out = [...lines];
    targets.forEach((target, i) => {
        const source = sources[i];
        if (!source) return;
        const line = { ...out[target], text: out[target].text.trimEnd() };
        const from = Math.max(1, source.text.trimEnd().length);
        const to = line.text.length;
        const taken = new Set<number>();
        line.chords = source.chords.map(chord => {
            let at = chord.at >= from
                ? to + (chord.at - from) // past the words, as far past them
                : wordStart(line.text, Math.round(chord.at / from * to));
            line.text = line.text.padEnd(at, ' ');
            while (taken.has(at) && at < line.text.length) at = nextWordStart(line.text, at);
            taken.add(at);
            return { id: newId(), at, name: chord.name };
        });
        out[target] = tidyLine(line);
    });
    return out;
}

/** Put a chord on a letter, replacing the one there */
export function placeChord(lines: ChartLine[], line: number, at: number, name: string, id = newId()): ChartLine[] {
    const target = lines[line];
    const pos = offBarLine(target.text, Math.min(at, target.text.length));
    const chords = [...target.chords.filter(chord => chord.at != pos), { id, at: pos, name }].sort((a, b) => a.at - b.at);
    return replaced(lines, line, { ...target, chords });
}

/** Rename a chord; with `all`, every chord with its name */
export function renameChord(lines: ChartLine[], id: number, name: string, all: boolean): ChartLine[] {
    const old = lines.flatMap(line => line.chords).find(chord => chord.id == id)?.name;
    const renames = (chord: ChartChord) => chord.id == id || (all && chord.name == old);
    return lines.map(line => {
        if (!line.chords.some(renames)) return line;
        return { ...line, chords: line.chords.map(chord => renames(chord) ? { ...chord, name } : chord) };
    });
}

export function removeChord(lines: ChartLine[], id: number): ChartLine[] {
    return lines.map(line => {
        if (!line.chords.some(chord => chord.id == id)) return line;
        return { ...line, chords: line.chords.filter(chord => chord.id != id) };
    });
}

export function moveChord(lines: ChartLine[], id: number, to: ChartPos): ChartLine[] {
    const chord = lines.flatMap(line => line.chords).find(chord => chord.id == id);
    if (!chord || !hasLane(lines[to.line])) return lines;
    return placeChord(removeChord(lines, id), to.line, to.ch, chord.name, id);
}

/**
 * Move the bar line at `from` to the gap before `to`, through whatever is there. Chords stay on their letters;
 * one on the bar line goes with it. Returns the line and where the bar line is; null if it doesn't move.
 */
export function moveBarLine(line: ChartLine, from: number, to: number): { line: ChartLine, at: number } | null {
    if (line.text[from] != '|' || to == from || to == from + 1) return null;
    const rest = line.text.slice(0, from) + line.text.slice(from + 1);
    const at = to > from ? to - 1 : to;
    const text = rest.slice(0, at) + '|' + rest.slice(at);
    const chords = line.chords.map(chord => {
        if (chord.at == from) return { ...chord, at };
        const without = chord.at > from ? chord.at - 1 : chord.at;
        return { ...chord, at: without >= at ? without + 1 : without };
    });
    return { line: tidyLine({ ...line, text, chords }), at };
}

/** Make a line a section (its brackets and colon go), a comment, or lyrics again. Only lyrics keep chords. */
export function setKind(lines: ChartLine[], line: number, kind: 'lyrics' | 'section' | 'comment'): ChartLine[] {
    return lines.map((l, i) => {
        if (i != line) return l;
        const chords = kind == 'lyrics' ? l.chords : [];
        const text = kind == 'section' ? headingText(l.text) : l.text;
        return { ...l, kind, chords, text };
    });
}

/** "Title: Saints" (Artist, Subtitle, Key, Capo), as OnSong writes metadata: typed, it becomes a metadata line */
export function typedMeta(text: string): { field: MetaField, value: string } | null {
    const match = /^\s*([a-z]+)\s*:\s*(.*?)\s*$/i.exec(text);
    const field = match && META_FIELDS.find(field => field == match[1].toLowerCase());
    return field ? { field, value: match[2] } : null;
}

/** A metadata line as the words it was typed as ("Key: G"), or words as metadata */
export function setMeta(lines: ChartLine[], line: number, meta: { field: MetaField, value: string } | null): ChartLine[] {
    return lines.map((l, i) => {
        if (i != line) return l;
        if (meta) return { ...l, chords: [], kind: meta.field, text: meta.value };
        const field = metaField(l);
        const text = field ? `${metaLabel(field)}: ${l.text}` : l.text;
        return { ...l, kind: 'lyrics', text };
    });
}

/** "Verse 2" for `[Verse 2]` or `Verse 2:` */
export const headingText = (text: string) => text.trim().replace(/^\[\s*/, '').replace(/\s*\]$/, '').replace(/\s*:$/, '').trim();

/** "Verse 1", "Chorus", "[Bridge]", "Solo x2"… alone on a line: typed, it becomes a section */
export const looksLikeHeading = (text: string) =>
    /^\s*\[?\s*(intro|verse|chorus|pre-?chorus|bridge|solo|outro|interlude|refrain|coda|tag|instrumental|break)(\s*\d+[a-z]?)?(\s*\([^()]*\))?(\s*[x×]\s*\d+)?\s*\]?\s*:?\s*$/i.test(text);

// Words: what Ctrl+arrows jump over and a double click selects. Bar lines and spaces separate them.
export function isWordStart(text: string, i: number): boolean {
    if (i < 0 || i >= text.length) return false;
    const inWord = /[^\s|]/.test(text[i]);
    const afterGap = i == 0 || /[\s|]/.test(text[i - 1]);
    return inWord && afterGap;
}

export function nextWordStart(text: string, from: number): number {
    for (let i = from + 1; i < text.length; i++) if (isWordStart(text, i)) return i;
    return text.length;
}

export function previousWordStart(text: string, from: number): number {
    for (let i = from - 1; i > 0; i--) if (isWordStart(text, i)) return i;
    return 0;
}

/** The word start nearest to `at` */
function wordStart(text: string, at: number): number {
    if (at >= text.length) return text.length;
    for (let d = 0; d <= text.length; d++) {
        if (isWordStart(text, at - d)) return at - d;
        if (isWordStart(text, at + d)) return at + d;
    }
    return at;
}

/** The word around `at`, from its first letter to after its last */
export function wordAround(text: string, at: number): [number, number] {
    let start = at, end = at;
    while (start > 0 && /[^\s|]/.test(text[start - 1])) start--;
    while (end < text.length && /[^\s|]/.test(text[end])) end++;
    return [start, end];
}
