<script lang="ts">
    import { faChevronLeft, faChevronRight, faCopy, faDownload, faPencil, faPlay, faTrashCan } from '@fortawesome/free-solid-svg-icons';
    import { Spinner } from 'flowbite-svelte';
    import Fa from 'svelte-fa';
    import { keyLabel } from '$lib/chords/chordSymbols';
    import { chartKey, type Chart } from '$lib/chart/chart';
    import { fileTypeLabel, isBronto } from '$lib/songFiles/fileTypes';
    import type { SongDocument } from '$lib/songFiles/songDocument';
    import { songFileUrl, type SongFile } from '$lib/songFiles/songFile';
    import DeleteConfirmRow from '../controls/DeleteConfirmRow.svelte';
    import PinButton from '../controls/PinButton.svelte';
    import Stepper from '../controls/Stepper.svelte';
    import ChartEditor from '../chart/ChartEditor.svelte';
    import ChartView from '../chart/ChartView.svelte';
    import DownloadPanel from './DownloadPanel.svelte';
    import IRealChartView from './IRealChartView.svelte';
    import MarkdownView from './MarkdownView.svelte';
    import PdfView from './PdfView.svelte';
    import TextEditor from './TextEditor.svelte';

    /**
     * The file selected in the folder, shown in full: charts, documents, or a download panel. When `editable`, charts and
     * Markdown can be edited; other charts are edited as a .bronto copy. A card from `sm` up, edge to edge on phones.
     */
    let { editable, songId, file, document, error, pinned, onTogglePin, playable, inPlayer, onPlay, transpose = $bindable(), activeBar,
        editing = $bindable(), unsavedText = $bindable(), onSaveText, onCloseEditor, onEditCopy, onSaveChart, onChartDone, onDelete }: {
        editable: boolean, // edit, pin and delete
        songId: number,
        file: SongFile | null,
        document: SongDocument | null, // `file`, once loaded
        error: string | null,
        pinned: boolean,
        onTogglePin: () => void,
        playable: boolean, // a chart with bars, which the player can play
        inPlayer: boolean, // the player plays this chart
        onPlay: () => void, // put this chart in the player and play it
        transpose: number, // semitones, for charts
        activeBar: number | null, // the bar the player is on, when a chart drives it
        editing: boolean, // `file` is open in an editor
        unsavedText: boolean, // in the text editor (charts save as you type)
        onSaveText: (text: string) => Promise<void>,
        onCloseEditor: () => void,
        onEditCopy: () => void, // a chart that isn't .bronto
        onSaveChart: (text: string) => Promise<void>,
        onChartDone: (chart: Chart) => void,
        onDelete: () => Promise<void>,
    } = $props();

    let confirmingDelete = $state<string | null>(null); // the path of the file asked about

    let pdfPage = $state(1);
    let pdfPages = $state(0);

    let key = $derived(document?.kind == 'chart' ? chartKey(document.chart) : document?.kind == 'iReal' ? document.song.key : undefined);
    let isChart = $derived((document?.kind == 'chart' && !!key) || document?.kind == 'iReal');
    const copyName = (file: SongFile) => file.name.replace(/\.[^.]*$/, '') + '.bronto';
    const transposeBy = (semitones: number) => transpose = Math.min(11, Math.max(-11, transpose + semitones));

    const outlineButton = 'inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-3 text-[13px] font-medium text-gray-900 hover:bg-gray-50 focus:outline-none focus:ring-4 focus:ring-primary-300';
    // File actions: icon over label in a row of equal buttons on phones, inline from `sm` up
    const actionLayout = 'h-16 flex-col justify-center gap-1.5 sm:h-9 sm:flex-row sm:gap-2';
    const actionButton = `${actionLayout} inline-flex items-center rounded-lg border px-3 text-[13px] font-medium focus:outline-none focus:ring-4 focus:ring-primary-300`;
</script>

<!-- While editing, the chord picker may reach past the card -->
<section aria-label="Viewer" class="{editing ? '' : 'overflow-hidden'} border-y border-gray-200 sm:rounded-lg sm:border-x">
    {#if file && editing && document?.kind == 'chart'}
        <ChartEditor {file} chart={document.chart} onSave={onSaveChart} onDone={onChartDone} />
    {:else if file && editing}
        <TextEditor {songId} {file} bind:dirty={unsavedText} onSave={onSaveText} onCancel={onCloseEditor} />
    {:else if file}
        <div class="flex min-h-[60px] flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-gray-200 py-3 pl-4 pr-4 sm:py-2 sm:pl-5">
            <div class="flex w-full min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 sm:w-auto">
                <span class="font-medium text-gray-900 [overflow-wrap:anywhere]">{file.name}</span>
                <span class="text-[13px] text-gray-500">{document?.typeLabel ?? fileTypeLabel(file)}</span>
                {#if playable}
                    <button type="button" aria-pressed={inPlayer} onclick={() => inPlayer || onPlay()}
                        aria-label={inPlayer ? 'This chart is in the player' : 'Play this chart in the player'} title={inPlayer ? 'In the player' : 'Play this chart in the player'}
                        class="ml-auto inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border text-primary-700 focus:outline-none focus:ring-4 focus:ring-primary-300 sm:ml-0 sm:h-9 sm:w-9
                            {inPlayer ? 'cursor-default border-primary-300 bg-primary-100' : 'border-gray-300 bg-white hover:bg-gray-50'}">
                        <Fa icon={faPlay} size="sm" />
                    </button>
                {/if}
            </div>
            <div class="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                {#if isChart}
                    <div class="w-full sm:mr-3 sm:w-auto">
                        <Stepper class="justify-between" label="Key" value={keyLabel(key, transpose)} decreaseLabel="Transpose down a semitone" increaseLabel="Transpose up a semitone"
                            onDecrease={() => transposeBy(-1)} onIncrease={() => transposeBy(1)} />
                    </div>
                {:else if document?.kind == 'pdf' && pdfPages > 1}
                    <div role="group" aria-label="Pages" class="ml-auto flex items-center gap-1.5 sm:ml-0 sm:mr-3">
                        <button type="button" class="{outlineButton} w-9 px-0" aria-label="Previous page" disabled={pdfPage == 1} onclick={() => pdfPage--}><Fa icon={faChevronLeft} size="xs" /></button>
                        <span class="min-w-[96px] text-center text-sm text-gray-700">Page {pdfPage} of {pdfPages}</span>
                        <button type="button" class="{outlineButton} w-9 px-0" aria-label="Next page" disabled={pdfPage == pdfPages} onclick={() => pdfPage++}><Fa icon={faChevronRight} size="xs" /></button>
                    </div>
                {/if}
                <div class="grid w-full auto-cols-fr grid-flow-col gap-2 sm:flex sm:w-auto">
                    {#if editable && (document?.kind == 'markdown' || (document?.kind == 'chart' && isBronto(file)))}
                        <button type="button" class="{actionButton} border-gray-300 bg-white text-gray-900 hover:bg-gray-50" onclick={() => editing = true}><Fa icon={faPencil} size="xs" />Edit</button>
                    {:else if editable && document?.kind == 'chart'}
                        <button type="button" class="{actionButton} border-gray-300 bg-white text-gray-900 hover:bg-gray-50" title="Creates {copyName(file)} next to it" onclick={onEditCopy}>
                            <Fa icon={faCopy} size="xs" />Edit a copy
                        </button>
                    {/if}
                    {#if document?.kind != 'download'}
                        <a href={songFileUrl(songId, file, true)} class="{actionButton} border-gray-300 bg-white text-gray-900 hover:bg-gray-50"><Fa icon={faDownload} size="xs" />Download</a>
                        {#if editable}<PinButton {pinned} onToggle={onTogglePin} class={actionLayout} />{/if}
                    {/if}
                    {#if editable}
                        <button type="button" aria-expanded={confirmingDelete == file.path} onclick={() => confirmingDelete = file.path}
                            class="{actionButton} border-red-300 text-red-700 {confirmingDelete == file.path ? 'bg-red-50' : 'bg-white hover:bg-red-50'}">
                            <Fa icon={faTrashCan} size="xs" />Delete
                        </button>
                    {/if}
                </div>
            </div>
        </div>
        {#if confirmingDelete == file.path}
            <DeleteConfirmRow name={file.name} onCancel={() => confirmingDelete = null} onConfirm={onDelete} />
        {/if}

        {#if error}
            <p class="px-10 py-8 text-sm text-gray-600">{error}</p>
        {:else if !document}
            <div class="flex justify-center py-14"><Spinner /></div>
        {:else if document.kind == 'chart'}
            <ChartView chart={document.chart} timeline={document.timeline} {transpose} {activeBar} />
        {:else if document.kind == 'iReal'}
            <IRealChartView song={document.song} timeline={document.timeline} {transpose} {activeBar} />
        {:else if document.kind == 'markdown'}
            <MarkdownView text={document.text} />
        {:else if document.kind == 'pdf'}
            <PdfView url={document.url} bind:page={pdfPage} bind:pageCount={pdfPages} />
        {:else}
            <DownloadPanel {file} downloadUrl={songFileUrl(songId, file, true)} />
        {/if}
    {:else}
        <div class="flex flex-col items-center gap-2 px-6 pb-16 pt-14 text-center">
            <div class="text-xl font-bold text-gray-900">No document open</div>
            <p class="text-sm text-gray-600">Select a document in the folder above to open it here.</p>
        </div>
    {/if}
</section>
