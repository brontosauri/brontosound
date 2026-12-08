import { api } from '$lib/api';
import type { SongParams } from '$lib/api/routes';
import type { Pins, SongFile } from '$lib/api/songbook';
import { playableChart, openDocument, chartDocument, documentKey, type SongDocument } from '$lib/songFiles/songDocument';
import { defaultFiles, fileTypeLabel, slotOf } from '$lib/songFiles/fileTypes';
import { fileAtPath, folderOf, joinPath } from '$lib/songFiles/songFile';
import { chartOf, isAudio, audioOf } from '$lib/songFiles/chartAudio';
import { uploadSongFile, type Upload } from '$lib/songFiles/upload';
import type { PlayerSource } from '$lib/player/loadEngine';
import type { ChartFollows } from '$lib/chart/chartClock';
import { writeBronto } from '$lib/chart/bronto';
import { emptyChart, type Chart } from '$lib/chart/chart';

/**
 * The song page's state: the folder being browsed, the file in the viewer, what the player plays, the pins,
 * and the changes made from the page: uploads, new charts, deletions, edits.
 * Pinned files open with the page; with nothing pinned, the first document and the first audio file do.
 * An audio file and its chart (`<audio>.bronto`) open together, wherever either is opened.
 */
export class SongPageState {
    // Raw state: files and documents are replaced, never changed, and keep their identity (chart timelines are keyed by object)
    folderPath = $state('');
    files = $state.raw<SongFile[]>([]);
    folderError = $state<string | null>(null);
    viewerFile = $state.raw<SongFile | null>(null);
    siblings = $state.raw<SongFile[]>([]); // the files in the viewer file's folder
    document = $state.raw<SongDocument | null>(null); // the viewer file, once loaded
    documentError = $state<string | null>(null);
    playerSource = $state.raw<PlayerSource | null>(null); // one at a time: an audio or MIDI file, or a chart's track
    autoplay = $state(false); // play the player source once it loads
    transpose = $state(0); // the chart's key, in semitones
    pins = $state.raw<Pins>({ document: null, audio: null });
    syncingFolder = $state(false); // Sync folder
    uploads = $state<Upload[]>([]);
    editing = $state(false); // the viewer file is open in the text editor
    syncing = $state(false); // the chart editor opens syncing
    unsavedText = $state(false); // in the editor

    playerFile = $derived(this.playerSource?.kind == 'file' ? this.playerSource.file : null);
    audio = $derived(this.viewerFile && audioOf(this.viewerFile, this.siblings)); // the one the chart in the viewer is synced with
    audioFiles = $derived(this.siblings.filter(isAudio).map(file => ({ file, chart: chartOf(file, this.siblings) }))); // ones it can be synced with
    /** What the chart in the viewer plays: its audio file, else its bars on the metronome */
    chartSource = $derived<PlayerSource | null>(this.audio ? { kind: 'file', file: this.audio } : chartSourceOf(this.document));
    chartInPlayer = $derived.by(() => {
        const chart = this.chartSource;
        const playing = this.playerSource;
        return !!chart && playing?.kind == chart.kind && playing.file.path == chart.file.path;
    });
    /** What the viewer follows in the player */
    follows = $derived.by((): ChartFollows | null => {
        if (!this.chartInPlayer) return null;
        return this.chartSource!.kind == 'file' ? 'audio' : 'metronome';
    });

    constructor(private song: SongParams, rootFiles: SongFile[], folderError: string | null, pins: Pins) {
        this.files = rootFiles;
        this.folderError = folderError;
        this.pins = pins;

        const known = (path: string) => rootFiles.find(file => file.path == path) ?? fileAtPath(path);
        const defaults = defaultFiles(rootFiles);
        let document = pins.document ? known(pins.document) : defaults.document;
        let audio = pins.audio ? known(pins.audio) : defaults.audio;
        const chartAudio = document && audioOf(document, rootFiles);
        if (chartAudio && !pins.audio) audio = chartAudio;
        else if (audio && !pins.document) document = chartOf(audio, rootFiles) ?? document;
        if (audio) this.playerSource = { kind: 'file', file: audio };
        if (document) this.openInViewer(document);
    }

    /** Folders are browsed, playable files go to the player, the rest to the viewer; an audio file and its chart go together */
    open(file: SongFile) {
        const slot = slotOf(file);
        const partner = chartOf(file, this.files) ?? audioOf(file, this.files);
        if (slot == 'folder') {
            this.browse(file.path);
        } else if (slot == 'player') {
            this.play({ kind: 'file', file }, false);
            if (partner && partner.path != this.viewerFile?.path && this.leaveEditor()) this.openInViewer(partner);
        } else if (this.leaveEditor()) {
            this.openInViewer(file);
            if (partner) this.putInPlayer(partner);
        }
    }

    /** A file in the player, unless it's there already */
    private putInPlayer(file: SongFile) {
        if (this.playerFile?.path != file.path) this.play({ kind: 'file', file }, false);
    }

    /** Put the chart in the viewer in the player, replacing what was there, and play it */
    playChart() {
        if (this.chartSource) this.play(this.chartSource, true);
    }

    closePlayer() {
        this.playerSource = null;
    }

    private play(source: PlayerSource, autoplay: boolean) {
        this.playerSource = source;
        this.autoplay = autoplay;
    }

    async browse(folderPath: string) {
        this.folderPath = folderPath;
        try {
            this.files = await this.listFolder(folderPath);
            this.folderError = null;
            if (this.viewerFile && folderOf(this.viewerFile) == folderPath) this.siblings = this.files;
        } catch (e) {
            this.files = [];
            this.folderError = (e as Error).message;
        }
    }

    openInViewer(file: SongFile) {
        this.viewerFile = file;
        this.editing = false;
        this.transpose = 0;
        return Promise.all([this.loadSiblings(file), this.loadDocument(file)]);
    }

    isPinned(file: SongFile): boolean {
        return file.path == this.pins.document || file.path == this.pins.audio;
    }

    /** Pin the file in the viewer or in the player, replacing the previous pin; or unpin it */
    async togglePin(pin: keyof Pins) {
        const file = pin == 'document' ? this.viewerFile : this.playerFile;
        if (!file) return;
        const pins = { ...this.pins, [pin]: this.pins[pin] == file.path ? null : file.path };
        this.pins = await api('PUT /bands/[band]/songs/[song]/pins', { params: this.song, body: pins });
    }

    /** Close the text editor, asking first if it has unsaved changes. False if the user stays. */
    leaveEditor(): boolean {
        if (this.editing && this.unsavedText && !confirm(`Discard your changes to ${this.viewerFile?.name}?`)) return false;
        this.editing = false;
        this.unsavedText = false;
        this.syncing = false;
        return true;
    }

    /** A new chart in the folder shown, opened in the editor */
    async newChart() {
        if (!this.leaveEditor()) return;
        const file = await this.createFile(this.folderPath, 'chart', '');
        if (file) this.openInEditor(file, emptyChart());
    }

    /** The chart in the viewer as a .bronto file next to it, opened in the editor: other formats are read, never written */
    async editCopy() {
        const document = this.document;
        if (document?.kind != 'chart') return;
        const file = await this.createFile(folderOf(document.file), document.file.name.replace(/\.[^.]*$/, ''), writeBronto(document.chart));
        if (file) this.openInEditor(file, document.chart);
    }

    /** The audio file the chart in the viewer is synced with, in the player */
    cueAudio() {
        if (this.audio) this.putInPlayer(this.audio);
    }

    /** Sync the chart in the viewer with its audio file, in the editor */
    startSync() {
        if (!this.audio || this.document?.kind != 'chart') return;
        this.cueAudio();
        this.syncing = true;
        this.editing = true;
    }

    /**
     * Sync a chart with one of the audio files next to it: its `<audio>.bronto`, a copy of `chart` if there's none yet
     * (the chart itself stays as it is), opened in the editor, syncing
     */
    async syncCopy(audio: SongFile, chart: Chart) {
        if (!this.leaveEditor()) return;
        const existing = chartOf(audio, this.siblings);
        if (existing) {
            await this.openInViewer(existing);
            return this.startSync();
        }
        const file = await this.createFile(folderOf(audio), audio.name, writeBronto(chart));
        if (!file) return;
        this.putInPlayer(audio);
        this.syncing = true;
        this.openInEditor(file, chart);
    }

    private openInEditor(file: SongFile, chart: Chart) {
        this.viewerFile = file;
        this.loadSiblings(file);
        this.document = chartDocument(file, fileTypeLabel(file), chart);
        this.documentError = null;
        this.transpose = 0;
        this.editing = true;
    }

    /** Saving as you type: the editor stays open */
    async saveChart(file: SongFile, text: string) {
        await this.save(file, text);
    }

    /** Done editing: the viewer shows the chart as saved */
    closeChart(chart: Chart) {
        if (this.viewerFile) this.document = chartDocument(this.viewerFile, fileTypeLabel(this.viewerFile), chart);
        this.editing = false;
        this.syncing = false;
    }

    /** A .bronto file in a folder, as an upload is made: shown there while it's sent, with what went wrong if it fails */
    private async createFile(folder: string, baseName: string, text: string): Promise<SongFile | null> {
        const taken = (folder == this.folderPath ? this.files : await this.listFolder(folder)).map(file => file.name);
        let name = `${baseName}.bronto`;
        for (let n = 2; taken.includes(name); n++) name = `${baseName} ${n}.bronto`;

        this.uploads.push({ file: new File([text], name), folder, progress: null, error: null });
        const upload = this.uploads.at(-1)!; // the reactive copy
        try {
            await uploadSongFile(this.song, upload, fraction => upload.progress = fraction);
        } catch (e) {
            upload.error = (e as Error).message;
            return null;
        }
        this.uploads = this.uploads.filter(other => other !== upload);
        await this.browse(this.folderPath);
        return fileAtPath(joinPath(folder, name));
    }

    /** The viewer file's folder: the one shown, or another one */
    private async loadSiblings(file: SongFile) {
        const folder = folderOf(file);
        this.siblings = folder == this.folderPath ? this.files : [];
        if (folder == this.folderPath) return;
        const files = await this.listFolder(folder).catch(() => []);
        if (this.viewerFile === file) this.siblings = files;
    }

    private listFolder(folder: string): Promise<SongFile[]> {
        return api('GET /bands/[band]/songs/[song]/files', { params: this.song, query: { folder } });
    }

    private save(file: SongFile, text: string): Promise<void> {
        return api('PUT /bands/[band]/songs/[song]/files/[...path]', { params: { ...this.song, path: file.path }, file: text });
    }

    async saveText(file: SongFile, text: string) {
        await this.save(file, text);
        this.editing = false;
        this.unsavedText = false;
        await this.loadDocument(file);
    }

    /** Upload files into the folder being browsed, one at a time; the folder lists them once they're there */
    async upload(files: File[]) {
        if (files.length == 0) return;
        const folder = this.folderPath;
        this.uploads.push(...files.map(file => ({ file, folder, progress: null, error: null })));
        const added = this.uploads.slice(-files.length); // the reactive copies
        for (const upload of added) {
            try {
                await uploadSongFile(this.song, upload, fraction => upload.progress = fraction);
                upload.progress = 1;
            } catch (e) {
                upload.error = (e as Error).message;
            }
        }
        if (this.folderPath == folder) await this.browse(folder);
        this.uploads = this.uploads.filter(upload => !added.includes(upload) || upload.error);
    }

    dismissUpload(upload: Upload) {
        this.uploads = this.uploads.filter(other => other !== upload);
    }

    /** Delete a file from storage, closing it wherever it's open */
    async deleteFile(file: SongFile) {
        await api('DELETE /bands/[band]/songs/[song]/files/[...path]', { params: { ...this.song, path: file.path } });
        this.pins = (await api('GET /bands/[band]/songs/[song]', { params: this.song })).pins; // unpinned, if it was pinned
        if (this.viewerFile?.path == file.path) {
            this.viewerFile = null;
            this.document = null;
            this.editing = this.unsavedText = false;
        }
        if (this.playerSource?.file.path == file.path) this.closePlayer();
        await this.browse(this.folderPath);
    }

    /** Read the folder and the open document again from storage */
    async sync() {
        this.syncingFolder = true;
        const reads = [this.browse(this.folderPath)];
        if (this.viewerFile) reads.push(this.loadDocument(this.viewerFile));
        await Promise.all(reads);
        this.syncingFolder = false;
    }

    private async loadDocument(file: SongFile) {
        this.document = null;
        this.documentError = null;
        try {
            const document = await openDocument(this.song, file);
            if (this.viewerFile === file) this.document = document;
        } catch (e) {
            if (this.viewerFile === file) this.documentError = (e as Error).message;
        }
    }
}

function chartSourceOf(document: SongDocument | null): PlayerSource | null {
    const chart = playableChart(document);
    if (!chart) return null;
    return { kind: 'chart', file: chart.file, timeline: chart.timeline, key: documentKey(chart) };
}
