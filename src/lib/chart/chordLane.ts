import { hasLane, type ChartLine } from './chart';
import { offBarLine } from './chartEdits';

/**
 * The chord lane, walked from the keyboard: a cursor over the letters of a line, where chords go.
 * It steps over bar lines, as chords do.
 */

/** One letter left or right; `byChord`, to the chord before or after (or the line's start or end) */
export function laneStep(line: ChartLine, ch: number, direction: -1 | 1, byChord: boolean): number {
    const { text } = line;
    if (byChord) {
        const ats = line.chords.map(chord => chord.at);
        return (direction > 0 ? ats.find(at => at > ch) : ats.findLast(at => at < ch)) ?? (direction > 0 ? text.length : 0);
    }
    let at = ch + direction;
    while (at > 0 && at < text.length && text[at] == '|') at += direction;
    return offBarLine(text, Math.min(Math.max(at, 0), text.length));
}

/** The nearest line above or below that has a chord lane. Null at the top or bottom. */
export function laneLine(lines: ChartLine[], from: number, direction: -1 | 1): number | null {
    for (let i = from + direction; i >= 0 && i < lines.length; i += direction) {
        if (hasLane(lines[i])) return i;
    }
    return null;
}

/** Where the lane goes on another line: the same letter, or as near as the line allows */
export const laneAt = (line: ChartLine, ch: number) => offBarLine(line.text, Math.min(ch, line.text.length));
