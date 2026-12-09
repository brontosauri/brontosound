import { isPlayed, type Chart, type ChartLine } from './chart';
import { barRanges } from './chartBars';

/**
 * Where playback is in a chart, second by second: on its own metronome (its bars at its tempo, from 0),
 * or along its audio file, by its lines' timestamps (docs/bronto.md).
 */

/** The line playing and, in Bars, the bar (from 0) */
export interface ChartPlace {
    line: number;
    bar: number | null;
}

export type ChartFollows = 'metronome' | 'audio';

/** Seconds into playback, and what they're seconds of; while counting in, whether a click sounds now */
export interface Playhead {
    seconds: number;
    follows: ChartFollows;
    countInClick: boolean | null;
}

/** The place at a time; null where nothing plays */
export type ChartClock = (seconds: number) => ChartPlace | null;

/** Null when nothing can be followed: free time on the metronome, or no timestamps along an audio file */
export function chartClock(chart: Chart, follows: ChartFollows): ChartClock | null {
    const anchors = follows == 'audio' ? timestamps(chart) : [];
    if (follows == 'audio' && anchors.length == 0) return null;
    if (chart.time == 'bars') return barClock(chart, anchors);
    return follows == 'audio' ? lineClock(anchors) : null;
}

interface Timestamp {
    line: number;
    seconds: number;
}

/** The played lines' timestamps, each later than the one before: the others are ignored */
export function timestamps(chart: Chart): Timestamp[] {
    const out: Timestamp[] = [];
    chart.lines.forEach((line, i) => {
        if (isPlayed(line) && line.time !== null && line.time > (out.at(-1)?.seconds ?? -1)) out.push({ line: i, seconds: line.time });
    });
    return out;
}

/** Free time: a line plays from its timestamp to the next one */
function lineClock(anchors: Timestamp[]): ChartClock {
    return seconds => {
        const playing = anchors.findLast(anchor => anchor.seconds <= seconds);
        return playing ? { line: playing.line, bar: null } : null;
    };
}

/** Bars: spread evenly between two timestamps; before the first and after the last (or without any), at the chart's tempo */
function barClock(chart: Chart, anchors: Timestamp[]): ChartClock {
    const barSeconds = chart.beatsPerBar * 60 / chart.tempo;
    const ranges = barRanges(chart);
    // A timestamp is where its line starts, its pickup included
    const points = anchors.map(({ line, seconds }) => {
        const pickupBars = pickupBeats(chart.lines[line], chart.beatsPerBar) / chart.beatsPerBar;
        return { seconds, bar: ranges[line]!.first - pickupBars };
    });

    function barAt(seconds: number): number {
        const next = points.findIndex(point => point.seconds > seconds);
        const [a, b] = next < 0 ? [points.at(-1), undefined] : [points[next - 1], points[next]];
        if (a && b) return a.bar + (b.bar - a.bar) * (seconds - a.seconds) / (b.seconds - a.seconds);
        const from = a ?? b ?? { seconds: 0, bar: 0 };
        return from.bar + (seconds - from.seconds) / barSeconds;
    }

    return seconds => {
        const bar = Math.floor(barAt(seconds) + 1e-6);
        const line = ranges.findIndex(range => range && bar >= range.first && bar < range.first + range.count);
        return line < 0 ? null : { line, bar };
    };
}

/** The words before a line's first bar line are sung at the end of the bar before: a beat for each but the first, at least one, under a bar */
function pickupBeats(line: ChartLine, beatsPerBar: number): number {
    const words = line.text.split('|')[0].trim().split(/\s+/).filter(Boolean).length;
    return line.text.includes('|') && words ? Math.max(1, Math.min(words - 1, beatsPerBar - 1)) : 0;
}
