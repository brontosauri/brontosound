import { describe, expect, it } from 'vitest';
import { readBronto, writeBronto } from './bronto';
import type { Chart } from './chart';

/** Each line: its kind and text, or lyrics with chords in brackets */
const shown = (chart: Chart) => chart.lines.map(line => line.kind != 'lyrics' ? `${line.kind}: ${line.text}` : line.chords.reduceRight(
    (text, chord) => text.slice(0, chord.at) + `[${chord.name}]` + text.slice(chord.at), line.text));

const CHORDPRO = `{title: When the Saints Go Marching In}
{artist: Traditional}
{key: G}
# arranged by the band

{start_of_grid label="Intro"}
| G . . . | D7 . . . |: G . G7 . | C . . . :| x2
{end_of_grid}

{start_of_verse: Verse 1}
Oh when the [G]saints go marching in
When the [*Stop]saints [G][C]
{end_of_verse}

{soc}
Oh Lord I [G]want to [G7]be in that [C]number
{eoc}
{c: Horns only}
{chorus}
{start_of_tab}
e|---0---|
{end_of_tab}
{start_of_abc}
X:1
{end_of_abc}
{comment-guitar: For guitars only}`;

describe('.bronto', () => {
    it('reads ChordPro: metadata, sections (recalls are one), comments, grids as bars', () => {
        const chart = readBronto(CHORDPRO);
        expect(chart.time).toBe('free');
        expect(shown(chart)).toEqual([
            'title: When the Saints Go Marching In', 'artist: Traditional', 'key: G',
            'section: Intro', '|[G] |[D7] |[G] [G7] |[C] ', '',
            'section: Verse 1', 'Oh when the [G]saints go marching in', 'When the [*Stop]saints [G] [C]', '',
            'section: Chorus', 'Oh Lord I [G]want to [G7]be in that [C]number',
            'comment: Horns only', 'section: Chorus', 'e|---0---|',
        ]);
    });

    it('reads LRC: tags and timestamps', () => {
        const chart = readBronto('[ti:Saints]\n[ar:Traditional]\n[00:01.60]Oh when the saints\n[00:09.25][01:12.00]go marching in');
        expect(chart.lines.map(line => [line.kind, line.text, line.time])).toEqual([
            ['title', 'Saints', null], ['artist', 'Traditional', null], ['lyrics', 'Oh when the saints', 1.6], ['lyrics', 'go marching in', 9.25],
        ]);
    });

    it('counts bars with time and tempo', () => {
        const chart = readBronto('{time: 6/8}\n{tempo: 90}\n{x_bars_per_line: 2}\n|[G]Oh when the');
        expect([chart.time, chart.beatsPerBar, chart.beatUnit, chart.tempo, chart.barsPerLine]).toEqual(['bars', 6, 8, 90, 2]);
        expect(readBronto('{time: 4/4}\nOh').time).toBe('free');
    });

    it('writes what it reads, line for line, sections as x_section', () => {
        const file = `{title: Saints}
{key: G}
{time: 4/4}
{tempo: 120}
{x_bars_per_line: 4}

{x_section: Intro}
|[G] |[D7] |[G] |[D7]

{x_section: Chorus}
{comment: Softly}
[0:01.60]Oh when the |[G]saints go |marching |in |
Oh Lord I |[G]want to |[G7]be in that |[C]number |[Cm]
`;
        expect(writeBronto(readBronto(file))).toBe(file);
        expect(writeBronto(readBronto('{start_of_chorus: Chorus}\nAmen\n{end_of_chorus}'))).toBe('{x_section: Chorus}\nAmen\n');
    });
});
