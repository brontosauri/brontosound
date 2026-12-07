import { describe, expect, it } from 'vitest';
import { readBronto } from './bronto';
import { chartClock } from './chartClock';

describe('chartClock', () => {
    const free = readBronto('{x_section: Verse}\n[0:10.00]Oh when the saints\nGo marching in\n[0:20.00]Oh when the saints');

    it('follows an audio file line by line in free time', () => {
        const clock = chartClock(free, 'audio')!;
        expect(clock(5)).toBeNull();
        expect(clock(12)).toEqual({ line: 1, bar: null });
        expect(clock(19.9)).toEqual({ line: 1, bar: null });
        expect(clock(25)).toEqual({ line: 3, bar: null });
    });

    it('has nothing to follow without timestamps, or in free time on the metronome', () => {
        expect(chartClock(readBronto('Oh when the saints'), 'audio')).toBeNull();
        expect(chartClock(free, 'metronome')).toBeNull();
    });

    // 4/4 at 120 bpm: 2 s a bar
    const bars = readBronto('{time: 4/4}\n{tempo: 120}\n{x_bars_per_line: 2}\n\n|[G]Oh |when\n|the |saints\n|go |marching');

    it('counts bars at the tempo on the metronome', () => {
        const clock = chartClock(bars, 'metronome')!;
        expect(clock(0)).toEqual({ line: 0, bar: 0 });
        expect(clock(4.5)).toEqual({ line: 1, bar: 2 });
        expect(clock(13)).toBeNull();
    });

    it('spreads bars evenly between timestamps, and keeps the tempo outside them', () => {
        const stamped = readBronto('{time: 4/4}\n{tempo: 120}\n\n[0:10.00]|[G]Oh |when\n|the |saints\n[0:22.00]|go |marching');
        const clock = chartClock(stamped, 'audio')!;
        expect(clock(9)).toBeNull(); // half a bar before the first: not a bar of the chart
        expect(clock(12.9)).toEqual({ line: 0, bar: 0 }); // 4 bars in 12 s: 3 s a bar
        expect(clock(13.1)).toEqual({ line: 0, bar: 1 });
        expect(clock(19.1)).toEqual({ line: 1, bar: 3 });
        expect(clock(25)).toEqual({ line: 2, bar: 5 }); // 2 s a bar again
    });

    it('starts a timestamp at the pickup', () => {
        const pickup = readBronto('{time: 4/4}\n{tempo: 120}\n\n[0:10.00]Oh when the |[G]saints |go');
        const clock = chartClock(pickup, 'audio')!;
        expect(clock(10.5)).toBeNull(); // "Oh when the": 2 beats, 1 s
        expect(clock(11.1)).toEqual({ line: 0, bar: 0 });
    });

    it('ignores a timestamp not later than the one before', () => {
        const clock = chartClock(readBronto('[0:10.00]One\n[0:05.00]Two\n[0:15.00]Three'), 'audio')!;
        expect(clock(12)).toEqual({ line: 0, bar: null });
        expect(clock(16)).toEqual({ line: 2, bar: null });
    });
});
