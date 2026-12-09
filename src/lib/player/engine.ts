/**
 * Something the player plays: an audio file, a MIDI file, or a chart's metronome.
 * Times are seconds into the song at its own tempo, whatever the playback speed.
 */
export interface PlaybackEngine {
    readonly duration: number;
    position(): number;
    play(from: number): void;
    /** Jump while playing, without a count-in */
    seek(to: number): void;
    /** Jump while playing once playback reaches `at`, on time: engines that play beats */
    jumpAt?(at: number, to: number): void;
    pause(): void;
    /** While counting in: true as a click sounds, false between clicks; null otherwise. Engines that count in */
    countInClick?(): boolean | null;
    setSpeed(rate: number): void; // 1 = the song's own tempo
    setTranspose(semitones: number): void; // fractions of a semitone for fine pitch
    dispose(): void;
}

let context: AudioContext | null = null;

/** The page's AudioContext, created on first use */
export function audioContext(): AudioContext {
    context ??= new AudioContext();
    return context;
}

/** Browsers keep audio suspended until the user acts: call this when the user plays */
export function resumeAudio() {
    const audio = audioContext();
    if (audio.state == 'suspended') audio.resume();
}

export async function fetchArrayBuffer(url: string): Promise<ArrayBuffer> {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Couldn't load the file: ${response.statusText}`);
    return response.arrayBuffer();
}
