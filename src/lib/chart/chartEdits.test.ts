import { describe, expect, it } from 'vitest';
import { readBronto } from './bronto';
import type { ChartLine } from './chart';
import { guessBars, timelineOf, withGuessedBars } from './chartBars';
import { chordsOnto, clipOf, deleteRange, insertLines, insertText, moveBarLine, moveChord, setMeta, splitLine, typedMeta } from './chartEdits';

const lines = (text: string) => readBronto(text).lines;
const shown = (lines: ChartLine[]) => lines.map(line => (line.kind == 'lyrics' ? '' : `${line.kind}: `) + line.chords.reduceRight(
    (text, chord) => text.slice(0, chord.at) + `[${chord.name}]` + text.slice(chord.at), line.text));

describe('chart edits', () => {
    const verse = lines('Oh when the [G]saints\ngo marching [D7]in');

    it('moves chords with the text, and drops them with their letter', () => {
        expect(shown(insertText(verse, { line: 0, ch: 3 }, 'oh '))).toEqual(['Oh oh when the [G]saints', 'go marching [D7]in']);
        expect(shown(deleteRange(verse, { line: 0, ch: 12 }, { line: 0, ch: 13 }))).toEqual(['Oh when the aints', 'go marching [D7]in']);
        expect(shown(deleteRange(verse, { line: 0, ch: 18 }, { line: 1, ch: 0 }))).toEqual(['Oh when the [G]saintsgo marching [D7]in']);
    });

    it('splits lines, and opens one above at the start', () => {
        expect(shown(splitLine(verse, { line: 0, ch: 12 }))).toEqual(['Oh when the ', '[G]saints', 'go marching [D7]in']);
        expect(shown(splitLine(verse, { line: 1, ch: 0 }))).toEqual(['Oh when the [G]saints', '', 'go marching [D7]in']);
    });

    it('pastes lines into a line', () => {
        const clip = clipOf(verse, { line: 0, ch: 12 }, { line: 1, ch: 2 });
        const pasted = insertLines(lines('Amen'), { line: 0, ch: 2 }, clip);
        expect(shown(pasted.lines)).toEqual(['Am[G]saints', 'goen']);
        expect(pasted.caret).toEqual({ line: 1, ch: 2 });
    });

    it('pastes chords onto other words', () => {
        const target = lines('Oh when the sun refuse to shine');
        expect(shown(chordsOnto(target, [0], clipOf(verse, { line: 0, ch: 0 }, { line: 0, ch: 18 })))).toEqual(['Oh when the sun refuse [G]to shine']); // at the same share of the line
    });

    it('moves a chord, keeping its id', () => {
        const id = verse[0].chords[0].id;
        const moved = moveChord(verse, id, { line: 1, ch: 3 });
        expect(shown(moved)).toEqual(['Oh when the saints', 'go [G]marching [D7]in']);
        expect(moved[1].chords[0].id).toBe(id);
    });
});

describe('bar lines and metadata', () => {
    it('moves a bar line through any letter, keeping chords on theirs and taking one on the bar along', () => {
        const [line] = lines('Oh when the |[G]saints go [C]|marching');
        const [first, second] = [line.text.indexOf('|'), line.text.lastIndexOf('|')];
        expect(shown([moveBarLine(line, first, 9)!.line])).toEqual(['Oh when t|he [G]saints go [C]|marching']);
        expect(shown([moveBarLine(line, second, first + 2)!.line])).toEqual(['Oh when the |[G]s[C]|aints go marching']);
        expect(moveBarLine(line, first, first + 1)).toBeNull();
    });

    it('keeps a chord written on a bar line there', () => {
        expect(shown(lines('in [C]|[Cm]number'))).toEqual(['in [C]|[Cm]number']);
    });

    it('reads typed metadata, and turns it back into words', () => {
        expect(typedMeta('Key: G')).toEqual({ field: 'key', value: 'G' });
        expect(typedMeta('Chorus: louder')).toBeNull();
        const meta = setMeta(lines('Title: Saints'), 0, typedMeta('Title: Saints'));
        expect([meta[0].kind, meta[0].text]).toEqual(['title', 'Saints']);
        expect(setMeta(meta, 0, null)[0].text).toBe('Title: Saints');
    });
});

describe('chart bars', () => {
    const chart = readBronto('{time: 4/4}\n{tempo: 100}\n{x_bars_per_line: 4}\n{start_of_verse: Verse}\nOh when the |[G]saints go |marching |in |\nOh when the [G]saints go marching [D7]in\n{end_of_verse}');

    it('guesses the downbeats of a line without bar lines', () => {
        const guess = guessBars(chart, chart.lines[2]);
        expect(guess).toEqual({ at: [12, 19, 22, 31], emptyAfter: 0 });
        expect(shown([withGuessedBars(chart.lines[2], guess)])).toEqual(['Oh when the |[G]saints |go |marching |[D7]in']);
        expect(guessBars(chart, readBronto('[G]   [D7]').lines[0])).toEqual({ at: [0, 3], emptyAfter: 2 });
    });

    it('plays its bars in sections', () => {
        const timeline = timelineOf(chart)!;
        expect([timeline.tempo, timeline.bars, timeline.sections]).toEqual([100, 8, [{ name: 'Verse', bars: { first: 0, count: 8 } }]]);
        expect(timeline.barsOf.get(chart.lines[2])).toEqual({ first: 4, count: 4 });
    });
});
