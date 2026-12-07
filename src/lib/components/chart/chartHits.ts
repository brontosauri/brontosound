import type { ChartLine, ChartPos } from '$lib/chart/chart';

/** What the pointer is on, in a drawn chart (ChartLineView's `data-` attributes) */
export type ChartHit =
    | { kind: 'chord', id: number, line: number }
    | { kind: 'guess', line: number, bar: number } // the line's `bar`th guessed bar line
    | { kind: 'bar', line: number, ch: number, after: boolean } // a bar line, through the chord lane and the letters
    | { kind: 'slot', line: number, ch: number } // the chord lane over a letter
    | { kind: 'letter', line: number, ch: number, after: boolean } // `after`: on the letter's right half
    | { kind: 'end', line: number }; // a line, past its letters

export function hitAt(target: EventTarget | null, clientX: number): ChartHit | null {
    if (!(target instanceof Element)) return null;
    const lineElement = target.closest<HTMLElement>('[data-line]');
    if (!lineElement) return null;
    const line = Number(lineElement.dataset.line);
    const chord = target.closest<HTMLElement>('[data-chord]');
    if (chord) return { kind: 'chord', id: Number(chord.dataset.chord), line };
    const guess = target.closest<HTMLElement>('[data-guess]');
    if (guess) return { kind: 'guess', line, bar: Number(guess.dataset.guess) };
    const cell = target.closest<HTMLElement>('[data-ch]');
    if (!cell) {
        const first = lineElement.querySelector('[data-ch]'); // left of it (the margin): the line's start
        return first && clientX < first.getBoundingClientRect().left ? { kind: 'letter', line, ch: 0, after: false } : { kind: 'end', line };
    }
    const ch = Number(cell.dataset.ch);
    const box = cell.getBoundingClientRect();
    const after = clientX > box.left + box.width / 2;
    if (cell.dataset.bar !== undefined) return { kind: 'bar', line, ch, after };
    if (target.closest('[data-slot]')) return { kind: 'slot', line, ch };
    return { kind: 'letter', line, ch, after };
}

/** What the pointer is on at a point of the window: while dragging, events don't come from under the pointer */
export const hitAtPoint = (x: number, y: number) => hitAt(document.elementFromPoint(x, y), x);

/** Where a click puts the caret */
export function caretAt(hit: ChartHit, lines: ChartLine[]): ChartPos {
    const line = lines[hit.line];
    switch (hit.kind) {
        case 'letter': case 'bar': return { line: hit.line, ch: Math.min(hit.ch + (hit.after ? 1 : 0), line.text.length) };
        case 'slot': return { line: hit.line, ch: hit.ch };
        case 'chord': return { line: hit.line, ch: line.chords.find(chord => chord.id == hit.id)?.at ?? 0 };
        default: return { line: hit.line, ch: line.text.length };
    }
}
