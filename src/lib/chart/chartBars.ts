import type { BarRange, ChartTimeline, TimelineSection } from '$lib/chords/chartTimeline';
import { isPlayed, type Chart, type ChartLine } from './chart';
import { isWordStart } from './chartEdits';

/**
 * Bars, for a chart in Bars (docs/bronto.md): each `|` in a line starts a bar, and the words before the first one
 * are a pickup, sung in the bar before. A line without bar lines lasts the chart's bars per line.
 */

export const barLinesIn = (text: string) => text.split('|').length - 1;
export const lineBars = (chart: Chart, line: ChartLine) => barLinesIn(line.text) || chart.barsPerLine;

/** The bars each line takes, in order (null for lines that aren't played). Empty when the chart doesn't count bars. */
export function barRanges(chart: Chart): (BarRange | null)[] {
    if (chart.time != 'bars') return [];
    let first = 0;
    return chart.lines.map(line => {
        if (!isPlayed(line)) return null;
        const range = { first, count: lineBars(chart, line) };
        first += range.count;
        return range;
    });
}

/** How the chart plays in the player: its bars at its tempo, in its sections. Null in free time. */
export function timelineOf(chart: Chart): ChartTimeline | null {
    const ranges = barRanges(chart);
    const barsOf = new Map<object, BarRange>();
    const sections: TimelineSection[] = [{ name: '', bars: { first: 0, count: 0 } }];
    let bars = 0;
    chart.lines.forEach((line, i) => {
        if (line.kind == 'section') sections.push({ name: line.text, bars: { first: bars, count: 0 } });
        const range = ranges[i];
        if (!range) return;
        barsOf.set(line, range);
        sections.at(-1)!.bars.count += range.count;
        bars += range.count;
    });
    if (bars == 0) return null;
    return { tempo: chart.tempo, beatsPerBar: chart.beatsPerBar, bars, sections: sections.filter(section => section.bars.count > 0), barsOf };
}

/** Where a line without bar lines likely has its downbeats, drawn as placeholders: letters that start bars, and empty bars after the words */
export interface BarGuess {
    at: number[];
    emptyAfter: number;
}

const NO_GUESS: BarGuess = { at: [], emptyAfter: 0 };

/**
 * The bars per line spread evenly over the words, from the first chord when it comes in the first half of the line
 * (the words before it are the pickup), else from the first word, preferring letters with a chord.
 * A line without words gets a bar per chord. Bars the words can't hold are empty bars at the end.
 */
export function guessBars(chart: Chart, line: ChartLine): BarGuess {
    if (chart.time != 'bars' || !isPlayed(line) || line.text.includes('|')) return NO_GUESS;
    const { text } = line;
    const count = Math.max(1, chart.barsPerLine);
    const chordsAt = line.chords.map(chord => chord.at);
    const end = text.trimEnd().length;
    if (end == 0) {
        const at = chordsAt.slice(0, count);
        return { at, emptyAfter: count - at.length };
    }

    const firstWord = text.search(/[^\s|]/);
    const downbeat = chordsAt.length && chordsAt[0] <= end / 2 ? chordsAt[0] : firstWord;
    const hasChord = (i: number) => chordsAt.includes(i);
    const candidates: number[] = [];
    for (let i = downbeat + 1; i < end; i++) if (isWordStart(text, i) || hasChord(i)) candidates.push(i);

    const at = [downbeat];
    for (let bar = 1; bar < count; bar++) {
        const target = downbeat + (end - downbeat) * bar / count;
        const score = (i: number) => Math.abs(i - target) - (hasChord(i) ? 3 : 0);
        const best = candidates.filter(i => i > at.at(-1)!).sort((a, b) => score(a) - score(b))[0];
        if (best === undefined) break;
        at.push(best);
    }
    return { at, emptyAfter: count - at.length };
}

/** Where the text's bar lines are */
export const barLinePositions = (text: string): number[] => [...text].flatMap((char, i) => char == '|' ? [i] : []);

/** Where a line's bars start: at its bar lines, else where they're guessed */
export const barStarts = (line: ChartLine, guess: BarGuess): number[] =>
    line.text.includes('|') ? barLinePositions(line.text) : guess.at;

/** The line with its placeholders as bar lines: `|` before each guessed downbeat, ` |` for each empty bar */
export function withGuessedBars(line: ChartLine, guess: BarGuess): ChartLine {
    let { text } = line;
    let chords = line.chords;
    for (const at of [...guess.at].sort((a, b) => b - a)) {
        text = text.slice(0, at) + '|' + text.slice(at);
        chords = chords.map(chord => chord.at >= at ? { ...chord, at: chord.at + 1 } : chord);
    }
    return { ...line, text: text + ' |'.repeat(guess.emptyAfter), chords };
}
