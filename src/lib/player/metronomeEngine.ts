import { secondsPerBar, type ChartTimeline } from '$lib/chords/chartTimeline';
import { audioContext, resumeAudio, type PlaybackEngine } from './engine';
import { LookaheadScheduler, MediaClock } from './mediaClock';

/**
 * A chart in the player (one in Bars, or iReal Pro's): a metronome counting through its bars.
 * Transposing is the viewer's business, so `setTranspose` does nothing here.
 */
export class MetronomeEngine implements PlaybackEngine {
    click = true; // audible beats; without, the chart still follows along
    countIn = true; // two bars of clicks before playback starts: 1---2---1-2-3-4
    readonly duration: number;
    private context = audioContext();
    private clock = new MediaClock(this.context);
    private scheduler = new LookaheadScheduler(this.context, this.clock, (from, to, timeOf) => this.schedule(from, to, timeOf));
    private beat: number; // seconds per beat at the chart's tempo
    private rate = 1;
    private clicks = new Set<OscillatorNode>(); // scheduled, to silence them on pause
    private countInClicks: number[] = []; // when the count-in's clicks sound, in context time

    constructor(private timeline: ChartTimeline) {
        this.duration = timeline.bars * secondsPerBar(timeline);
        this.beat = 60 / timeline.tempo;
    }

    position() {
        return Math.min(this.clock.position(), this.duration);
    }

    play(from: number) {
        resumeAudio();
        const beatsPerBar = this.timeline.beatsPerBar;
        const beats = this.countIn ? countInBeats(beatsPerBar) : [];
        const beat = this.beat / this.rate;
        const start = this.context.currentTime + 0.05;
        this.countInClicks = beats.map(i => start + i * beat);
        beats.forEach(i => this.playClick(start + i * beat, i % beatsPerBar == 0));
        const countInLength = this.countIn ? 2 * beatsPerBar * beat : 0;
        this.clock.start(from, this.rate, 0.05 + countInLength);
        this.scheduler.start(from);
    }

    /** While counting in: true for half a beat from each click, false between them; null otherwise */
    countInClick(): boolean | null {
        if (!this.clock.countingIn) return null;
        const now = this.context.currentTime;
        const flash = this.beat / this.rate / 2;
        return this.countInClicks.some(click => now >= click && now < click + flash);
    }

    seek(to: number) {
        this.clock.start(to, this.rate);
        this.scheduler.start(to);
    }

    jumpAt(at: number, to: number) {
        this.clock.jumpAt(at, to);
    }

    pause() {
        this.scheduler.stop();
        this.clock.stop();
        this.clicks.forEach(click => click.stop());
        this.clicks.clear();
    }

    setSpeed(rate: number) {
        this.rate = rate;
        this.clock.setRate(rate);
    }

    setTranspose() {}

    dispose() {
        this.pause();
    }

    /** Click on every beat between `from` and `to` (song time), accenting the first of each bar */
    private schedule(from: number, to: number, contextTimeOf: (songTime: number) => number) {
        if (!this.click) return;
        for (let beat = Math.ceil(from / this.beat - 1e-6); beat * this.beat < to; beat++) {
            this.playClick(contextTimeOf(beat * this.beat), beat % this.timeline.beatsPerBar == 0);
        }
    }

    private playClick(time: number, accent: boolean) {
        const oscillator = new OscillatorNode(this.context, { frequency: accent ? 1600 : 1000 });
        const gain = new GainNode(this.context, { gain: 0 });
        gain.gain.setValueAtTime(accent ? 0.5 : 0.3, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
        oscillator.connect(gain).connect(this.context.destination);
        this.clicks.add(oscillator);
        oscillator.onended = () => this.clicks.delete(oscillator);
        oscillator.start(time);
        oscillator.stop(time + 0.06);
    }
}

/** The count-in's beats, from 0: the first bar's first and middle beats (just the first when it has none), then every beat of the second */
function countInBeats(beatsPerBar: number): number[] {
    const firstBar = beatsPerBar % 2 == 0 ? [0, beatsPerBar / 2] : [0];
    const secondBar = Array.from({ length: beatsPerBar }, (_, i) => beatsPerBar + i);
    return [...firstBar, ...secondBar];
}
