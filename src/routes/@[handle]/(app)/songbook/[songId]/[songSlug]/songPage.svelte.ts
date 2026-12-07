import { fetchApi } from '$lib/db';
import { playableChart, openDocument, chartDocument, type SongDocument } from '$lib/songFiles/songDocument';
import { defaultFiles, fileTypeLabel, slotOf } from '$lib/songFiles/fileTypes';
import { fileAtPath, joinPath, songFileUrl, type SongFile, type SongPins } from '$lib/songFiles/songFile';
import { uploadSongFile, type Upload } from '$lib/songFiles/upload';
import type { PlayerSource } from '$lib/player/loadEngine';
import { writeBronto } from '$lib/chart/bronto';
import { emptyChart, chartKey, type Chart } from '$lib/chart/chart';
import { bandApi } from '$lib/bandApi';

/**
 * The song page's state: the folder being browsed, the file in the viewer, what the player plays, the pins,
 * and the changes made from the page: uploads, new charts, deletions, edits.
 * Pinned files open with the page; with nothing pinned, the first document and the first audio file do.
 */
export class SongPageState {
    // Raw state: files and documents are replaced, never changed, and keep their identity (chart timelines are keyed by object)
    folderPath = $state('');
    files = $state.raw<SongFile[]>([]);
    folderError = $state<string | null>(null);
    viewerFile = $state.raw<SongFile | null>(null);
    document = $state.raw<SongDocument | null>(null); // the viewer file, once loaded
    documentError = $state<string | null>(null);
    playerSource = $state.raw<PlayerSource | null>(null); // one at a time: an audio or MIDI file, or a chart's track
    autoplay = $state(false); // play the player source once it loads
    transpose = $state(0); // the chart's key, in semitones
    pins = $state.raw<SongPins>({ pinnedDocument: null, pinnedAudio: null });
    syncing = $state(false);
    uploads = $state<Upload[]>([]);
    editing = $state(false); // the viewer file is open in the text editor
    unsavedText = $state(false); // in the editor

    playerFile = $derived(this.playerSource?.kind == 'file' ? this.playerSource.file : null);
    chartSource = $derived(chartSourceOf(this.document)); // the chart in the viewer, when it has bars to play
    chartInPlayer = $derived(this.playerSource?.kind == 'chart' && this.playerSource.file.path == this.viewerFile?.path);

    constructor(private songId: number, rootFiles: SongFile[], folderError: string | null, pins: SongPins) {
        this.files = rootFiles;
        this.folderError = folderError;
        this.pins = pins;

        const known = (path: string) => rootFiles.find(file => file.path == path) ?? fileAtPath(path);
        const defaults = defaultFiles(rootFiles);
        const document = pins.pinnedDocument ? known(pins.pinnedDocument) : defaults.document;
        const audio = pins.pinnedAudio ? known(pins.pinnedAudio) : defaults.audio;
        if (audio) this.playerSource = { kind: 'file', file: audio };
        if (document) this.openInViewer(document);
    }

    /** Folders are browsed, playable files go to the player, the rest to the viewer */
    open(file: SongFile) {
        const slot = slotOf(file);
        if (slot == 'folder') {
            this.browse(file.path);
        } else if (slot == 'player') {
            this.play({ kind: 'file', file }, false);
        } else if (this.leaveEditor()) {
            this.openInViewer(file);
        }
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
        } catch (e) {
            this.files = [];
            this.folderError = (e as Error).message;
        }
    }

    openInViewer(file: SongFile) {
        this.viewerFile = file;
        this.editing = false;
        this.transpose = 0;
        return this.loadDocument(file);
    }

    isPinned(file: SongFile): boolean {
        return file.path == this.pins.pinnedDocument || file.path == this.pins.pinnedAudio;
    }

    /** Pin the file in the viewer or in the player, replacing the previous pin; or unpin it */
    async togglePin(pin: keyof SongPins) {
        const file = pin == 'pinnedDocument' ? this.viewerFile : this.playerFile;
        if (!file) return;
        const pins = { ...this.pins, [pin]: this.pins[pin] == file.path ? null : file.path };
        this.pins = await fetchApi(bandApi(`/song/${this.songId}/pins`), { method: 'POST', body: JSON.stringify(pins) });
    }

    /** Close the text editor, asking first if it has unsaved changes. False if the user stays. */
    leaveEditor(): boolean {
        if (this.editing && this.unsavedText && !confirm(`Discard your changes to ${this.viewerFile?.name}?`)) return false;
        this.editing = false;
        this.unsavedText = false;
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
        const folder = document.file.path.split('/').slice(0, -1).join('/');
        const file = await this.createFile(folder, document.file.name.replace(/\.[^.]*$/, ''), writeBronto(document.chart));
        if (file) this.openInEditor(file, document.chart);
    }

    private openInEditor(file: SongFile, chart: Chart) {
        this.viewerFile = file;
        this.document = chartDocument(file, fileTypeLabel(file), chart);
        this.documentError = null;
        this.transpose = 0;
        this.editing = true;
    }

    /** Saving as you type: the editor stays open */
    async saveChart(file: SongFile, text: string) {
        await fetchApi(songFileUrl(this.songId, file), { method: 'PUT', body: text });
    }

    /** Done editing: the viewer shows the chart as saved */
    closeChart(chart: Chart) {
        if (this.viewerFile) this.document = chartDocument(this.viewerFile, fileTypeLabel(this.viewerFile), chart);
        this.editing = false;
    }

    /** A .bronto file in a folder, as an upload is made: shown there while it's sent, with what went wrong if it fails */
    private async createFile(folder: string, baseName: string, text: string): Promise<SongFile | null> {
        const taken = (folder == this.folderPath ? this.files : await this.listFolder(folder)).map(file => file.name);
        let name = `${baseName}.bronto`;
        for (let n = 2; taken.includes(name); n++) name = `${baseName} ${n}.bronto`;

        this.uploads.push({ file: new File([text], name), folder, progress: null, error: null });
        const upload = this.uploads.at(-1)!; // the reactive copy
        try {
            await uploadSongFile(this.songId, upload, fraction => upload.progress = fraction);
        } catch (e) {
            upload.error = (e as Error).message;
            return null;
        }
        this.uploads = this.uploads.filter(other => other !== upload);
        await this.browse(this.folderPath);
        return fileAtPath(joinPath(folder, name));
    }

    private listFolder(folderPath: string): Promise<SongFile[]> {
        return fetchApi(bandApi(`/song/${this.songId}/folder?path=${encodeURIComponent(folderPath)}`));
    }

    async saveText(file: SongFile, text: string) {
        await fetchApi(songFileUrl(this.songId, file), { method: 'PUT', body: text });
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
                await uploadSongFile(this.songId, upload, fraction => upload.progress = fraction);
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
        this.pins = await fetchApi(songFileUrl(this.songId, file), { method: 'DELETE' });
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
        this.syncing = true;
        await Promise.all([this.browse(this.folderPath), this.viewerFile && this.loadDocument(this.viewerFile)]);
        this.syncing = false;
    }

    private async loadDocument(file: SongFile) {
        this.document = null;
        this.documentError = null;
        try {
            const document = await openDocument(this.songId, file);
            if (this.viewerFile === file) this.document = document;
        } catch (e) {
            if (this.viewerFile === file) this.documentError = (e as Error).message;
        }
    }
}

function chartSourceOf(document: SongDocument | null): PlayerSource | null {
    const chart = playableChart(document);
    if (!chart) return null;
    const key = chart.kind == 'chart' ? chartKey(chart.chart) : chart.kind == 'iReal' ? chart.song.key : undefined;
    return { kind: 'chart', file: chart.file, timeline: chart.timeline, key };
}
