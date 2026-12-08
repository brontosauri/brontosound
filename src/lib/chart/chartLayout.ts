import type { ChartLine } from './chart';
import type { BarGuess } from './chartBars';

/**
 * Room for chords: letters (spaces too) are drawn at their own width, and a chord takes the room of the letters up to
 * the next chord or bar line. When that's not enough, the next chord or bar line moves right.
 * A chord on a bar line gets room of its own, just before it.
 */

export interface CellRoom {
    before?: number; // px of room before the cell
}

export interface Measure {
    letter: (char: string) => number;
    chord: (name: string) => number;
}

export const BAR_LINE_WIDTH = 14;
export const EMPTY_BAR_WIDTH = 72; // a guessed bar after the words
const CHORD_GAP = 10; // the chord's padding, and a gap to the next

/** The room of each cell of the line: its letters, then the end (`text.length`), where the caret goes after the last letter */
export function roomFor(line: ChartLine, chordNames: string[], guess: BarGuess, measure: Measure): CellRoom[] {
    const { text } = line;
    const end = text.length;
    const isBarLine = (i: number) => text[i] == '|';
    const rooms: CellRoom[] = Array.from({ length: end + 1 }, () => ({}));
    const width = (i: number) => {
        if (i == end) return 0;
        if (isBarLine(i)) return BAR_LINE_WIDTH;
        return measure.letter(text[i]);
    };
    const addBefore = (i: number, px: number) => {
        rooms[i].before = (rooms[i].before ?? 0) + Math.ceil(px);
    };

    line.chords.forEach((chord, c) => {
        if (isBarLine(chord.at)) {
            addBefore(chord.at, measure.chord(chordNames[c]) + CHORD_GAP); // drawn just before the bar line
            return;
        }
        let stop = line.chords[c + 1]?.at ?? end + 1; // past the end: nothing follows
        for (let i = chord.at + 1; i < stop; i++) {
            if (isBarLine(i) || guess.at.includes(i)) {
                stop = i;
                break;
            }
        }
        let room = 0;
        for (let i = chord.at; i < Math.min(stop, end); i++) room += width(i);
        const missing = measure.chord(chordNames[c]) + CHORD_GAP - room;
        if (missing > 0 && stop <= end) addBefore(stop, missing);
    });
    return rooms;
}
