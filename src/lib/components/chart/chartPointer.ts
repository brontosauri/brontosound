import { hasLane, type ChartPos } from '$lib/chart/chart';
import type { ChartEditor } from './chartEditor.svelte';
import { caretAt, hitAt, hitAtPoint, type ChartHit } from './chartHits';

type Drag =
    | { kind: 'select' }
    | { kind: 'chord', id: number }
    | { kind: 'bar', line: number, at: number, started: boolean, click: ChartPos | null } // `click`: where the caret goes if it isn't dragged
    | { kind: 'guess', line: number, bar: number };

const HOLD_MS = 400;

/**
 * The pointer on a chart being edited. A click puts the caret (two: a word, three: the line); a click above a letter
 * writes a chord there. Chords and bar lines drag; dragging a guessed bar line makes the line's guesses bar lines first.
 * On touch a tap does the same, and a drag starts after holding still, so the chart still scrolls.
 */
export class ChartPointer {
    private drag: Drag | null = null;
    private from = { x: 0, y: 0 };
    private moved = false;
    private type = 'mouse';
    private holding: ReturnType<typeof setTimeout> | undefined;
    private dragged = false; // a touch drag ended: the click that follows isn't a tap

    constructor(private editor: ChartEditor, private area: () => HTMLElement | undefined, private focus: () => void) {}

    get touch() {
        return this.type != 'mouse';
    }

    down = (event: PointerEvent) => {
        this.type = event.pointerType;
        if (event.button != 0) return;
        const { editor } = this;
        if (editor.chordEdit && !editor.finishChord(true)) editor.finishChord(false);
        if (editor.lane) editor.leaveLane();
        if (editor.directiveMenu !== null) editor.chooseDirective(null);
        const hit = hitAt(event.target, event.clientX);
        if (!hit) return;
        this.from = { x: event.clientX, y: event.clientY };
        this.moved = false;
        const drag = this.dragOf(hit);
        if (this.touch) {
            if (drag) this.holding = setTimeout(() => this.start(drag, event.pointerId), HOLD_MS);
            return;
        }
        event.preventDefault();
        this.focus();
        if (hit.kind == 'slot') {
            editor.openChord(hit.line, hit.ch);
        } else if (drag) {
            this.start(drag, event.pointerId);
        } else {
            editor.setCaret(caretAt(hit, editor.lines), event.shiftKey);
            this.start({ kind: 'select' }, event.pointerId);
        }
    };

    move = (event: PointerEvent) => {
        const distance = Math.abs(event.clientX - this.from.x) + Math.abs(event.clientY - this.from.y);
        if (this.holding && distance > 8) this.stopHolding(); // scrolling
        const drag = this.drag;
        if (!drag) return this.hover(event);
        const hit = hitAtPoint(event.clientX, event.clientY);
        if (drag.kind == 'select') {
            if (hit) this.editor.setCaret(caretAt(hit, this.editor.lines), true);
            return;
        }
        if (!this.moved && distance < 4) return;
        const first = !this.moved;
        this.moved = true;
        if (drag.kind == 'chord') {
            if (first) this.editor.startDrag(drag.id);
            this.editor.dragTo(hit && hit.kind != 'guess' ? dropAt(hit) : null);
        } else if (drag.kind == 'guess') {
            const at = this.editor.keepGuessedBars(drag.line)[drag.bar];
            this.drag = at === undefined ? null : { kind: 'bar', line: drag.line, at, started: true, click: null };
        } else if (hit && hit.line == drag.line && hit.kind != 'guess') {
            const at = this.editor.moveBarLine(drag.line, drag.at, gapAt(hit, this.editor), !drag.started);
            if (at !== null) Object.assign(drag, { at, started: true });
        }
    };

    up = () => {
        this.stopHolding();
        const drag = this.drag;
        this.drag = null;
        if (!drag) return;
        if (this.touch) this.dragged = true;
        if (drag.kind == 'chord') {
            if (this.moved) this.editor.drop();
            else this.editor.editChord(drag.id);
        } else if (!this.moved && drag.kind == 'bar' && drag.click) {
            this.editor.setCaret(drag.click);
        } else if (!this.moved && drag.kind == 'guess') {
            this.editor.keepGuessedBars(drag.line);
        }
    };

    /** Escape, or the browser took the pointer: a drag goes back to where it started */
    cancel = () => {
        this.stopHolding();
        const drag = this.drag;
        this.drag = null;
        if (drag?.kind == 'chord') this.editor.drag = null;
        if (drag?.kind == 'bar' && drag.started) this.editor.undo();
    };

    get dragging() {
        return !!this.drag && this.drag.kind != 'select';
    }

    click = (event: MouseEvent) => {
        if (this.dragged) return this.dragged = false;
        const hit = hitAtPoint(event.clientX, event.clientY); // its target is the editor's while the pointer is captured
        if (!hit) return;
        if (this.touch) this.tap(hit);
        else if (hit.kind == 'letter' || hit.kind == 'end') {
            if (event.detail == 2) this.editor.selectWord(caretAt(hit, this.editor.lines));
            else if (event.detail >= 3) this.editor.selectLine(hit.line);
        }
    };

    /** While dragging on touch, the chart doesn't scroll (a listener that isn't passive) */
    touchMove = (event: TouchEvent) => {
        if (this.drag) event.preventDefault();
    };

    leave = () => {
        this.editor.hover = null;
    };

    private dragOf(hit: ChartHit): Drag | null {
        switch (hit.kind) {
            case 'chord': return { kind: 'chord', id: hit.id };
            case 'bar': return { kind: 'bar', line: hit.line, at: hit.ch, started: false, click: caretAt(hit, this.editor.lines) };
            case 'guess': return { kind: 'guess', line: hit.line, bar: hit.bar };
            default: return null;
        }
    }

    private start(drag: Drag, pointerId: number) {
        this.holding = undefined;
        this.drag = drag;
        if (this.touch) navigator.vibrate?.(10);
        this.area()?.setPointerCapture(pointerId);
    }

    private stopHolding() {
        clearTimeout(this.holding);
        this.holding = undefined;
    }

    /** With a mouse, the chord lane over a letter shows where a click puts a chord */
    private hover(event: PointerEvent) {
        if (this.touch) return;
        const hit = hitAt(event.target, event.clientX);
        const hover = hit?.kind == 'slot' && hasLane(this.editor.lines[hit.line]) ? { line: hit.line, ch: hit.ch } : null;
        if (hover?.line != this.editor.hover?.line || hover?.ch != this.editor.hover?.ch) this.editor.hover = hover;
    }

    /** Touch: a tap puts the caret, or opens a chord */
    private tap(hit: ChartHit) {
        const { editor } = this;
        if (hit.kind == 'chord') editor.editChord(hit.id);
        else if (hit.kind == 'guess') editor.keepGuessedBars(hit.line);
        else if (hit.kind == 'slot' && hasLane(editor.lines[hit.line])) editor.openChord(hit.line, hit.ch);
        else {
            editor.setCaret(caretAt(hit, editor.lines));
            this.focus();
        }
    }
}

/** Where a dragged chord lands: on the letter under the pointer */
function dropAt(hit: ChartHit): ChartPos {
    switch (hit.kind) {
        case 'letter': case 'bar': case 'slot': return { line: hit.line, ch: hit.ch };
        default: return { line: hit.line, ch: Infinity };
    }
}

/** Where a dragged bar line goes: the gap nearest the pointer */
function gapAt(hit: ChartHit, editor: ChartEditor): number {
    const line = editor.lines[hit.line];
    switch (hit.kind) {
        case 'letter': case 'bar': return hit.ch + (hit.after ? 1 : 0);
        case 'slot': return hit.ch;
        case 'chord': return line.chords.find(chord => chord.id == hit.id)?.at ?? line.text.length;
        default: return line.text.length;
    }
}
