import { parseChordsOverLyrics } from '$lib/chords/chordsOverLyrics';
import { isChord, keyUsesFlats, transposeNote } from '$lib/chords/chordSymbols';
import { writeLines } from '$lib/chart/bronto';
import { hasLane, isBlank, metaField, metaLabel, newId, chartChords, chartKey, type Chart, type ChartLine, type ChartPos } from '$lib/chart/chart';
import { laneAt, laneLine, laneStep } from '$lib/chart/chordLane';
import { barLinePositions, guessBars, withGuessedBars } from '$lib/chart/chartBars';
import {
    chordsOnto, clipOf, comparePos, deleteRange, insertLines, insertText, looksLikeHeading, moveBarLine, moveChord, nextWordStart, offBarLine,
    placeChord, previousWordStart, removeChord, renameChord, samePos, setKind, setMeta, splitLine, tidyLine, typedMeta, wordAround, type ClipLine,
} from '$lib/chart/chartEdits';
import { chartFromParsed } from '$lib/chart/chartFromParsed';
import type { LineMarks } from './ChartLineView.svelte';

/** The chord being written over a letter */
export interface ChordEdit {
    line: number;
    at: number;
    id: number | null; // the chord changed; null for a new one
    draft: string;
    all: boolean; // change every chord with its name
    back: 'text' | 'lane' | null; // opened from the words (`[`, Chord), where the caret goes on after it, or from the chord lane
    typed: boolean; // the draft is what was typed to open it
}

/** What `@` on a blank line makes it: a ChordPro directive (more to come) */
export type Directive = 'section' | 'comment';

/** Text settings a chart keeps beside its lines */
export type ChartTime = Pick<Chart, 'time' | 'beatsPerBar' | 'tempo' | 'barsPerLine'>;

interface Snapshot {
    chart: Chart;
    caret: ChartPos;
    anchor: ChartPos;
}

/** What the clipboard holds, as copied here: pasted back, it keeps everything */
interface Clip {
    text: string;
    lines: ClipLine[];
}

/**
 * A chart being edited: the text with a caret, chords put on letters, headings, bars, and undo.
 * Every change goes to `onChange`. The keyboard, the pointer and the menus drive it (ChartEditor.svelte).
 */
export class ChartEditor {
    chart = $state.raw() as Chart;
    caret = $state.raw<ChartPos>({ line: 0, ch: 0 });
    anchor = $state.raw<ChartPos>({ line: 0, ch: 0 }); // where the selection started
    focused = $state(false);
    hover = $state.raw<ChartPos | null>(null); // the letter under the pointer, in the chord lane
    chordEdit = $state<ChordEdit | null>(null);
    drag = $state.raw<{ id: number, to: ChartPos | null } | null>(null);
    lane = $state.raw<ChartPos | null>(null); // the chord lane's cursor, when the keyboard is up there
    held = $state<number | null>(null); // the chord the arrows move, in the lane
    directiveMenu = $state<number | null>(null); // the line `@` was typed on, while it asks what it's for
    private undoStack = $state.raw<Snapshot[]>([]);
    private redoStack = $state.raw<Snapshot[]>([]);
    canUndo = $derived(this.undoStack.length > 0);
    canRedo = $derived(this.redoStack.length > 0);

    private lastTyped: { time: number, line: number } | null = null; // quick typing on a line is one undo step
    private stick: { at: ChartPos, id: number } | null = null; // right after `[G]`, typing goes under the chord
    private goal: number | null = null; // the column ↑ and ↓ keep
    private clip: Clip | null = null;
    private composing: { at: ChartPos, length: number } | null = null;

    constructor(chart: Chart, private onChange: (chart: Chart) => void) {
        this.chart = chart;
    }

    get lines() {
        return this.chart.lines;
    }

    get selection(): { start: ChartPos, end: ChartPos } | null {
        const order = comparePos(this.anchor, this.caret);
        if (order == 0) return null;
        if (order < 0) return { start: this.anchor, end: this.caret };
        return { start: this.caret, end: this.anchor };
    }

    /** The chords offered when writing one: the chart's, then the key's */
    get chordSuggestions(): string[] {
        const used = chartChords(this.chart);
        const offered = [...used, ...keyChords(chartKey(this.chart))];
        const unique = offered.filter((name, i) => offered.indexOf(name) == i);
        return unique.slice(0, Math.max(8, used.length));
    }

    // ---- What each line shows ----

    marks(line: number): LineMarks | null {
        const { caret, chordEdit, drag, hover } = this;
        const selected = this.selectedOn(line);
        let pointed: number | null = null;
        if (chordEdit?.line == line) pointed = chordEdit.at;
        else if (hover?.line == line) pointed = hover.ch;
        const dropAt = drag?.to?.line == line ? drag.to.ch : null;
        const chordOn = chordEdit?.id ?? drag?.id ?? this.held;
        const hasChordOn = chordOn !== null && this.lines[line].chords.some(chord => chord.id == chordOn);
        const lane = this.lane?.line == line && !chordEdit ? this.lane.ch : null;
        if (caret.line != line && !selected && pointed === null && dropAt === null && !hasChordOn && lane === null) return null;
        return {
            caret: caret.line == line && !chordEdit && !drag && !this.lane ? caret.ch : null,
            lane,
            caretOn: this.focused,
            selected,
            hover: pointed,
            dropAt,
            dropName: drag ? this.chordNamed(drag.id) : '',
            chordOn: hasChordOn ? chordOn : null,
        };
    }

    /** The part of a line that's selected, from and to which letter */
    private selectedOn(line: number): [number, number] | null {
        const selection = this.selection;
        if (!selection || line < selection.start.line || line > selection.end.line) return null;
        const from = line == selection.start.line ? selection.start.ch : 0;
        const to = line == selection.end.line ? selection.end.ch : this.lines[line].text.length;
        return [from, to];
    }

    // ---- Changes and undo ----

    private snapshot = (): Snapshot => ({ chart: this.chart, caret: this.caret, anchor: this.anchor });

    /** Make a change, as one undo step. Quick typing on a line joins the step before, and so does `join` (a drag's moves). */
    private commit(change: { lines?: ChartLine[], time?: Partial<ChartTime>, caret?: ChartPos }, step: 'new' | 'typing' | 'join' = 'new') {
        const now = Date.now();
        const line = change.caret?.line ?? this.caret.line;
        const typing = step == 'typing';
        const joins = step == 'join' || (typing && this.lastTyped && now - this.lastTyped.time < 1500 && this.lastTyped.line == line);
        if (!joins) this.undoStack = [...this.undoStack.slice(-99), this.snapshot()];
        this.redoStack = [];
        this.lastTyped = typing ? { time: now, line } : null;
        this.apply({ ...this.chart, ...change.time, lines: (change.lines ?? this.lines).map(tidyLine) }, change.caret);
    }

    private apply(chart: Chart, caret?: ChartPos, anchor = caret) {
        this.chart = chart;
        this.caret = this.clamped(caret ?? this.caret);
        this.anchor = this.clamped(anchor ?? this.anchor);
        this.onChange(chart);
    }

    private clamped({ line, ch }: ChartPos): ChartPos {
        const last = Math.min(Math.max(line, 0), this.lines.length - 1);
        return { line: last, ch: Math.min(Math.max(ch, 0), this.lines[last].text.length) };
    }

    undo() {
        this.restore(this.undoStack, this.redoStack, (undo, redo) => {
            this.undoStack = undo;
            this.redoStack = redo;
        });
    }

    redo() {
        this.restore(this.redoStack, this.undoStack, (redo, undo) => {
            this.redoStack = redo;
            this.undoStack = undo;
        });
    }

    private restore(from: Snapshot[], to: Snapshot[], set: (from: Snapshot[], to: Snapshot[]) => void) {
        const last = from.at(-1);
        if (!last) return;
        set(from.slice(0, -1), [...to, this.snapshot()]);
        this.lastTyped = null;
        this.chordEdit = null;
        this.apply(last.chart, last.caret, last.anchor);
    }

    // ---- The caret ----

    setCaret(at: ChartPos, extend = false, keepGoal = false) {
        this.caret = this.clamped(at);
        if (!extend) this.anchor = this.caret;
        if (!keepGoal) this.goal = null;
        this.stick = null;
    }

    /** Arrow keys, Home and End; `byWord` (Ctrl) jumps words, or to the start or end of the chart */
    move(key: string, extend: boolean, byWord: boolean) {
        const selection = this.selection;
        if (selection && !extend && (key == 'ArrowLeft' || key == 'ArrowRight')) {
            this.setCaret(key == 'ArrowLeft' ? selection.start : selection.end);
            return;
        }
        const { line, ch } = this.caret;
        const text = this.lines[line].text;
        const last = this.lines.length - 1;
        if (key == 'ArrowUp' || key == 'ArrowDown') {
            this.goal ??= ch;
            const to = Math.min(Math.max(line + (key == 'ArrowUp' ? -1 : 1), 0), last);
            this.setCaret({ line: to, ch: this.goal }, extend, true);
        } else if (key == 'ArrowLeft') {
            this.setCaret(this.leftOf(this.caret, byWord), extend);
        } else if (key == 'ArrowRight') {
            this.setCaret(this.rightOf(this.caret, byWord), extend);
        } else if (key == 'Home') {
            this.setCaret(byWord ? { line: 0, ch: 0 } : { line, ch: 0 }, extend);
        } else if (key == 'End') {
            this.setCaret(byWord ? { line: last, ch: this.lines[last].text.length } : { line, ch: text.length }, extend);
        }
    }

    /** One letter (or word) left; at a line's start, the end of the line before */
    private leftOf({ line, ch }: ChartPos, byWord: boolean): ChartPos {
        if (ch > 0) {
            const text = this.lines[line].text;
            return { line, ch: byWord ? previousWordStart(text, ch) : ch - 1 };
        }
        if (line == 0) return { line: 0, ch: 0 };
        return { line: line - 1, ch: this.lines[line - 1].text.length };
    }

    /** One letter (or word) right; at a line's end, the start of the next */
    private rightOf(at: ChartPos, byWord: boolean): ChartPos {
        const { line, ch } = at;
        const text = this.lines[line].text;
        if (ch < text.length) return { line, ch: byWord ? nextWordStart(text, ch) : ch + 1 };
        if (line < this.lines.length - 1) return { line: line + 1, ch: 0 };
        return at;
    }

    selectAll() {
        this.anchor = { line: 0, ch: 0 };
        this.caret = { line: this.lines.length - 1, ch: this.lines.at(-1)!.text.length };
    }

    selectWord(at: ChartPos) {
        const [start, end] = wordAround(this.lines[at.line].text, at.ch);
        this.anchor = { line: at.line, ch: start };
        this.caret = { line: at.line, ch: end };
    }

    selectLine(line: number) {
        this.anchor = { line, ch: 0 };
        this.caret = { line, ch: this.lines[line].text.length };
    }

    // ---- Typing ----

    /** The lines without the selection, and where it was */
    private withoutSelection(): { lines: ChartLine[], at: ChartPos } {
        const selection = this.selection;
        if (!selection) return { lines: this.lines, at: this.caret };
        return { lines: deleteRange(this.lines, selection.start, selection.end), at: selection.start };
    }

    type(text: string) {
        if (this.directiveMenu !== null) this.chooseDirective(null); // typing on: `@` was a character
        if (text == '@' && !this.selection && isBlank(this.lines[this.caret.line])) {
            this.directiveMenu = this.caret.line;
            return;
        }
        const { lines, at } = this.withoutSelection();
        // A bar line right after another: a bar without words, with a space per beat for chords to sit on
        if (text == '|' && lines[at.line].text[at.ch - 1] == '|') text = ' '.repeat(this.chart.beatsPerBar) + '|';
        const keep = this.stick && samePos(this.stick.at, at) ? this.stick.id : undefined;
        this.commit({ lines: insertText(lines, at, text, keep), caret: { line: at.line, ch: at.ch + text.length } }, 'typing');
    }

    /** Text being composed (accents, phone keyboards): it replaces what was composed so far, and becomes one undo step when done */
    compose(text: string) {
        if (!this.composing) {
            const { lines, at } = this.withoutSelection();
            this.commit({ lines, caret: at });
            this.composing = { at, length: 0 };
        }
        const { at, length } = this.composing;
        const lines = insertText(deleteRange(this.lines, at, { line: at.line, ch: at.ch + length }), at, text);
        this.composing.length = text.length;
        this.apply({ ...this.chart, lines }, { line: at.line, ch: at.ch + text.length });
    }

    endComposition() {
        this.composing = null;
    }

    /**
     * Enter. "Verse 2", "Chorus", "[Bridge]"… alone on a line becomes a heading, and "Title: …" (Artist, Subtitle, Key, Capo)
     * a metadata line, in their own undo step: undo keeps the words.
     */
    enter() {
        const { lines, at } = this.withoutSelection();
        const line = lines[at.line];
        const typed = hasLane(line) && line.chords.length == 0 && at.ch >= line.text.trimEnd().length;
        const meta = typed ? typedMeta(line.text) : null;
        this.commit({ lines: splitLine(lines, at), caret: { line: at.line + 1, ch: 0 } });
        if (meta) this.commit({ lines: setMeta(this.lines, at.line, meta) });
        else if (typed && looksLikeHeading(line.text)) this.commit({ lines: setKind(this.lines, at.line, 'section') });
    }

    backspace(byWord: boolean) {
        if (this.selection) return this.deleteSelection();
        const { line, ch } = this.caret;
        const current = this.lines[line];
        const field = metaField(current);
        if (ch == 0 && field) return this.commit({ lines: setMeta(this.lines, line, null), caret: { line, ch: metaLabel(field).length + 2 } });
        if (ch == 0 && !hasLane(current) && !current.text) return this.commit({ lines: setKind(this.lines, line, 'lyrics') });
        if (ch > 0) {
            const from = { line, ch: byWord ? previousWordStart(current.text, ch) : ch - 1 };
            return this.commit({ lines: deleteRange(this.lines, from, this.caret), caret: from }, 'typing');
        }
        if (line == 0) return;
        const previous = this.lines[line - 1];
        if (isBlank(previous)) return this.commit({ lines: this.lines.toSpliced(line - 1, 1), caret: { line: line - 1, ch: 0 } });
        const end = { line: line - 1, ch: previous.text.length };
        this.commit({ lines: deleteRange(this.lines, end, this.caret), caret: end });
    }

    deleteForward(byWord: boolean) {
        if (this.selection) return this.deleteSelection();
        const { line, ch } = this.caret;
        const current = this.lines[line];
        if (ch < current.text.length) {
            const to = { line, ch: byWord ? nextWordStart(current.text, ch) : ch + 1 };
            return this.commit({ lines: deleteRange(this.lines, this.caret, to), caret: this.caret }, 'typing');
        }
        if (line == this.lines.length - 1) return;
        if (isBlank(current)) return this.commit({ lines: this.lines.toSpliced(line, 1), caret: { line, ch: 0 } });
        this.commit({ lines: deleteRange(this.lines, this.caret, { line: line + 1, ch: 0 }), caret: this.caret });
    }

    private deleteSelection() {
        const { lines, at } = this.withoutSelection();
        this.commit({ lines, caret: at });
    }

    // ---- Clipboard: ChordPro text, so it pastes anywhere ----

    /** The selection as text to copy; null when nothing is selected */
    copy(): string | null {
        const selection = this.selection;
        if (!selection) return null;
        const lines = clipOf(this.lines, selection.start, selection.end);
        const text = writeLines(lines.map(withPlaceholderIds)).join('\n');
        this.clip = { text, lines };
        return text;
    }

    /** What was copied here last */
    get copiedText(): string | null {
        return this.clip?.text ?? null;
    }

    cut(): string | null {
        const text = this.copy();
        if (text !== null) this.deleteSelection();
        return text;
    }

    /**
     * Paste ChordPro, chords over lyrics, synced lyrics or plain text: it's read in place.
     * `words` leaves the chords out; `chords` puts the chords on the lines with words from the caret on.
     * A whole chart pasted into an empty one brings its time and tempo.
     */
    paste(text: string, mode: 'all' | 'words' | 'chords' = 'all') {
        const read = this.clip?.text == text ? null : chartFromParsed(parseChordsOverLyrics(text));
        const clip = read ? read.lines.map(({ text, chords, kind, time }) => ({ text, chords, kind, time })) : this.clip!.lines;
        if (clip.length == 0) return;

        if (mode == 'chords') {
            const selection = this.selection;
            const [from, to] = selection ? [selection.start.line, selection.end.line] : [this.caret.line, this.lines.length - 1];
            const hasWords = (line: ChartLine) => hasLane(line) && /[\p{L}\p{N}]/u.test(line.text);
            const lineNumbers = this.lines.map((line, i) => i);
            const withWords = lineNumbers.filter(i => i >= from && i <= to && hasWords(this.lines[i]));
            const targets = withWords.slice(0, clip.length);
            if (targets.length) this.commit({ lines: chordsOnto(this.lines, targets, clip), caret: { line: targets.at(-1)!, ch: Infinity } });
            return;
        }

        const pasted = mode == 'words' ? clip.map(wordsOnly) : clip;
        const wasEmpty = this.lines.length == 1 && !this.lines[0].text && this.lines[0].chords.length == 0;
        const { lines, at } = this.withoutSelection();
        const result = insertLines(lines, at, pasted);
        let time: ChartTime | undefined;
        if (wasEmpty && read?.time == 'bars') {
            time = { time: read.time, beatsPerBar: read.beatsPerBar, tempo: read.tempo, barsPerLine: read.barsPerLine };
        }
        this.commit({ lines: result.lines, caret: result.caret, time });
    }

    // ---- Chords ----

    private chordNamed = (id: number) => this.lines.flatMap(line => line.chords).find(chord => chord.id == id)?.name ?? '';

    /** Write a chord over a letter: the one there, or a new one. `typed` starts the draft. */
    openChord(line: number, at: number, back: ChordEdit['back'] = null, typed?: string) {
        const target = this.lines[line];
        if (!target || !hasLane(target)) return;
        const chord = target.chords.find(chord => chord.at == at) ?? target.chords.find(chord => chord.at == offBarLine(target.text, at));
        const pos = chord?.at ?? offBarLine(target.text, Math.min(at, target.text.length));
        this.chordEdit = {
            line,
            at: pos,
            id: chord?.id ?? null,
            draft: typed ?? chord?.name ?? '',
            all: false,
            back,
            typed: typed !== undefined,
        };
        this.hover = null;
        this.held = null;
    }

    /** Change a chord, wherever it is */
    editChord(id: number) {
        const line = this.lines.findIndex(line => line.chords.some(chord => chord.id == id));
        if (line >= 0) this.openChord(line, this.lines[line].chords.find(chord => chord.id == id)!.at);
    }

    setChordDraft(draft: string) {
        if (this.chordEdit) this.chordEdit.draft = draft;
    }

    toggleChangeAll() {
        if (this.chordEdit) this.chordEdit.all = !this.chordEdit.all;
    }

    /** Close the chord being written, saving it if asked; false (and still open) when what's written isn't a chord */
    finishChord(save: boolean): boolean {
        const edit = this.chordEdit;
        if (!edit) return true;
        const name = edit.draft.trim();
        if (save && name && !isChordName(name)) return false;
        this.chordEdit = null;
        let added: number | null = null;
        if (save && edit.id !== null && !name) {
            this.commit({ lines: removeChord(this.lines, edit.id) });
        } else if (save && edit.id !== null && name != this.chordNamed(edit.id)) {
            this.commit({ lines: renameChord(this.lines, edit.id, name, edit.all) });
        } else if (save && edit.id === null && name) {
            added = newId();
            this.commit({ lines: placeChord(this.lines, edit.line, edit.at, name, added) });
        }
        if (edit.back == 'text') {
            this.setCaret({ line: edit.line, ch: edit.at });
            if (added !== null) this.stick = { at: this.caret, id: added };
        } else if (edit.back == 'lane') {
            this.lane = { line: edit.line, ch: edit.at };
        }
        return true;
    }

    /** How many chords share the name of the one being changed */
    get sameChords(): number {
        const id = this.chordEdit?.id;
        if (id == null) return 0;
        const name = this.chordNamed(id);
        return this.lines.flatMap(line => line.chords).filter(chord => chord.name == name).length;
    }

    removeChord(id: number) {
        if (this.chordEdit?.back == 'lane') this.lane = { line: this.chordEdit.line, ch: this.chordEdit.at };
        this.chordEdit = null;
        this.held = null;
        this.commit({ lines: removeChord(this.lines, id) });
    }

    // ---- The chord lane: chords from the keyboard ----

    /** Up from the words to the chord lane, over the caret */
    enterLane() {
        const { line, ch } = this.selection?.start ?? this.caret;
        if (!hasLane(this.lines[line])) return;
        this.anchor = this.caret;
        this.lane = { line, ch: laneAt(this.lines[line], ch) };
    }

    /** Back to the words, under the lane's cursor */
    leaveLane() {
        const at = this.lane;
        this.lane = null;
        this.held = null;
        if (at) this.setCaret(at);
    }

    get chordAtLane() {
        const lane = this.lane;
        return lane ? this.lines[lane.line].chords.find(chord => chord.at == lane.ch) : undefined;
    }

    /** ← → along the line (`byChord`: to the next chord), ↑ ↓ to the lines around; a held chord moves along */
    moveLane(key: string, byChord: boolean) {
        const lane = this.lane;
        if (!lane) return;
        let to: ChartPos | null = null;
        if (key == 'ArrowLeft' || key == 'ArrowRight') {
            to = { line: lane.line, ch: laneStep(this.lines[lane.line], lane.ch, key == 'ArrowLeft' ? -1 : 1, byChord && this.held === null) };
        } else if (key == 'Home' || key == 'End') {
            to = { line: lane.line, ch: laneAt(this.lines[lane.line], key == 'Home' ? 0 : Infinity) };
        } else {
            const line = laneLine(this.lines, lane.line, key == 'ArrowUp' ? -1 : 1);
            if (line !== null) to = { line, ch: laneAt(this.lines[line], lane.ch) };
        }
        if (!to || samePos(to, lane)) return;
        if (this.held !== null) this.commit({ lines: moveChord(this.lines, this.held, to) });
        this.lane = to;
    }

    /** Hold the chord under the lane's cursor, so the arrows move it; or let it go */
    toggleHold() {
        if (this.held === null) this.held = this.chordAtLane?.id ?? null;
        else this.held = null;
    }

    // ---- Bars ----

    /** A click on a guessed bar line: the line's guesses become bar lines. Returns where they are. */
    keepGuessedBars(line: number): number[] {
        const target = this.lines[line];
        const guess = guessBars(this.chart, target);
        if (!guess.at.length && !guess.emptyAfter) return [];
        this.commit({ lines: this.lines.map((l, i) => i == line ? withGuessedBars(l, guess) : l) });
        return barLinePositions(this.lines[line].text);
    }

    /** Drag a bar line along its line, to the gap before `to`. A drag's first move is an undo step, the others join it. */
    moveBarLine(line: number, from: number, to: number, first: boolean): number | null {
        const moved = moveBarLine(this.lines[line], from, to);
        if (!moved) return null;
        this.commit({ lines: this.lines.map((l, i) => i == line ? moved.line : l) }, first ? 'new' : 'join');
        return moved.at;
    }

    // ---- Dragging a chord ----

    startDrag(id: number) {
        this.drag = { id, to: null };
        this.hover = null;
    }

    dragTo(to: ChartPos | null) {
        if (!this.drag) return;
        const line = to && this.lines[to.line];
        let dropAt: ChartPos | null = null;
        if (line && hasLane(line)) dropAt = { line: to.line, ch: offBarLine(line.text, Math.min(to.ch, line.text.length)) };
        this.drag = { id: this.drag.id, to: dropAt };
    }

    drop() {
        const drag = this.drag;
        this.drag = null;
        if (drag?.to) this.commit({ lines: moveChord(this.lines, drag.id, drag.to) });
    }

    // ---- Sections, comments and time ----

    /** What the caret's line is */
    get caretKind() {
        return this.lines[this.caret.line].kind;
    }

    /** A blank line can become a section or a comment, and one can switch between them or back */
    get canSetKind(): boolean {
        const line = this.lines[this.caret.line];
        return !this.selection && (isBlank(line) || line.kind == 'section' || line.kind == 'comment');
    }

    /** Make the caret's line a section or a comment, or back into lyrics */
    setKind(kind: 'lyrics' | Directive) {
        if (this.caretKind != kind) this.commit({ lines: setKind(this.lines, this.caret.line, kind) });
    }

    /** The `@` menu's answer: the blank line becomes that; nothing, and `@` was just a character */
    chooseDirective(directive: Directive | null) {
        const line = this.directiveMenu;
        this.directiveMenu = null;
        if (line === null) return;
        if (directive) {
            this.commit({ lines: setKind(this.lines, line, directive), caret: { line, ch: 0 } });
        } else {
            const after = { line: this.caret.line, ch: this.caret.ch + 1 };
            this.commit({ lines: insertText(this.lines, this.caret, '@'), caret: after }, 'typing');
        }
    }

    setTime(time: Partial<ChartTime>) {
        this.commit({ time });
    }

    /** the selected lines that have a timestamp */
    get selectedTimestamps(): number[] {
        const selection = this.selection;
        if (!selection) return [];
        return this.lines.flatMap((line, i) => i >= selection.start.line && i <= selection.end.line && line.time !== null ? [i] : []);
    }

    /** Remove the selected lines' timestamps, so Sync gives them new ones */
    removeSelectedTimestamps() {
        const stamped = this.selectedTimestamps;
        if (stamped.length) this.commit({ lines: this.lines.map((line, i) => stamped.includes(i) ? { ...line, time: null } : line) });
    }

    /** When a line starts in its audio file; null: no timestamp */
    setTimestamp(line: number, time: number | null) {
        this.commit({ lines: this.lines.map((l, i) => i == line ? { ...l, time } : l) });
    }
}

const isChordName = (name: string) => isChord(name) || name.startsWith('*');

/** A copied line as a chart line, to write it out: ChordPro text keeps no ids */
function withPlaceholderIds(line: ClipLine): ChartLine {
    const chords = line.chords.map(chord => ({ ...chord, id: 0 }));
    return { ...line, id: 0, chords };
}

/** A pasted line without its chords; a line of chords alone becomes blank */
function wordsOnly(line: ClipLine): ClipLine {
    const chordsAlone = line.chords.length > 0 && !line.text.trim();
    return { ...line, chords: [], text: chordsAlone ? '' : line.text };
}

/** The chords of a key's scale: I ii iii IV V vi, or i III iv v VI VII in a minor key */
function keyChords(key: string | undefined): string[] {
    const match = key && /^([A-H][#b]?)\s*(m(?!aj)|min|-)?/.exec(key);
    if (!match) return [];
    const [, tonic, minor] = match;
    const degrees: [number, string][] = minor
        ? [[0, 'm'], [3, ''], [5, 'm'], [7, 'm'], [8, ''], [10, '']]
        : [[0, ''], [2, 'm'], [4, 'm'], [5, ''], [7, ''], [9, 'm']];
    return degrees.map(([semitones, quality]) => transposeNote(tonic, semitones, keyUsesFlats(key)) + quality);
}
