import { isPlayed, type Chart } from '$lib/chart/chart';
import type { SongFile } from '$lib/songFiles/songFile';
import type { ChartEditor } from './chartEditor.svelte';

/** What syncing a chart's lines with an audio file takes from the song page */
export interface SyncContext {
    audio: SongFile | null; // the chart's: `<audio>.bronto` is synced with `<audio>`
    audioFiles: { file: SongFile, chart: SongFile | null }[]; // next to the chart, with the charts synced with them
    position: number; // the player's, in seconds
    playing: boolean;
    togglePlay(): void;
    seek(seconds: number): void;
    cue(): void; // the chart's audio in the player
    start(): void; // the chart in the editor, syncing
    syncCopy(audio: SongFile, chart: Chart): void; // a copy of the chart, synced with another audio file
}

const REACTION = 0.12; // seconds between hearing a line start and pressing L
const LEAD_IN = 2; // seconds played before a line chosen to sync again

/**
 * Syncing a chart's lines with its audio file (docs/songPage.md): L, or a tap, gives the marked line the time heard
 * and marks the next. Times are edits of the chart, so they save and undo as the others do.
 */
export class ChartSync {
    on = $state(false);
    marked = $state<number | null>(null); // the line to sync next

    constructor(private editor: ChartEditor, private sync: SyncContext) {}

    /** From the first line without a timestamp, else from the top */
    start() {
        const lines = this.editor.lines;
        this.sync.cue();
        this.on = true;
        const unstamped = lines.findIndex(line => isPlayed(line) && line.time === null);
        this.marked = unstamped >= 0 ? unstamped : this.played(-1, 1);
    }

    stop() {
        this.on = false;
        this.marked = null;
    }

    /** The marked line starts now (while playing, a reaction time ago) */
    syncMarked() {
        if (this.marked === null) return;
        const seconds = Math.max(0, this.sync.position - (this.sync.playing ? REACTION : 0));
        this.editor.setTimestamp(this.marked, Math.round(seconds * 100) / 100);
        this.marked = this.played(this.marked, 1);
    }

    /** Sync a line next, played from just before its timestamp */
    mark(line: number) {
        if (!isPlayed(this.editor.lines[line])) return;
        this.marked = line;
        const time = this.editor.lines[line].time;
        if (time !== null) this.sync.seek(Math.max(0, time - LEAD_IN));
    }

    /** ↑ ↓: the line before or after */
    step(direction: 1 | -1) {
        this.marked = this.played(this.marked ?? -1, direction) ?? this.marked;
    }

    removeMarkedTimestamp() {
        if (this.marked !== null) this.editor.setTimestamp(this.marked, null);
    }

    /** Undo and redo mark the line whose timestamp they change */
    undo(redo = false) {
        const before = this.editor.lines.map(line => line.time);
        if (redo) this.editor.redo();
        else this.editor.undo();
        const changed = this.editor.lines.findIndex((line, i) => line.time !== before[i]);
        if (changed >= 0 && this.on) this.marked = changed;
    }

    /** The marked line's words, for the button that times it */
    get markedText(): string {
        return this.marked === null ? '' : this.editor.lines[this.marked].text.replaceAll('|', '').replace(/\s+/g, ' ').trim();
    }

    /** The next played line from `line` on, that way */
    private played(line: number, direction: 1 | -1): number | null {
        const lines = this.editor.lines;
        for (let i = line + direction; i >= 0 && i < lines.length; i += direction) if (isPlayed(lines[i])) return i;
        return null;
    }
}
