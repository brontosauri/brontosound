<script lang="ts">
    import { faBackwardStep, faChevronUp, faPause, faPlay, faRepeat, faSliders, faTrashCan, faXmark } from '@fortawesome/free-solid-svg-icons';
    import Fa from 'svelte-fa';
    import { untrack } from 'svelte';
    import type { PlayerSource } from '$lib/player/loadEngine';
    import { PlayerState } from '$lib/player/playerState.svelte';
    import { formatTime, type SnapUnit } from '$lib/player/snap';
    import type { SongParams } from '$lib/api/routes';
    import { songFileUrl } from '$lib/songFiles/songFile';
    import type { SoundfontChoice } from '$lib/files/soundfonts';
    import BottomSheet from '../controls/BottomSheet.svelte';
    import DeleteConfirmRow from '../controls/DeleteConfirmRow.svelte';
    import PinButton from '../controls/PinButton.svelte';
    import SegmentedControl from '../controls/SegmentedControl.svelte';
    import ToggleButton from '../controls/ToggleButton.svelte';
    import PlayerExtras from './PlayerExtras.svelte';
    import PlayerSettings from './PlayerSettings.svelte';
    import SourceLabel from './SourceLabel.svelte';
    import Timeline from './Timeline.svelte';

    /**
     * The player, fixed to the bottom of the screen, made for practising (docs/songPage.md):
     * Space plays and pauses, every play starts from the start point, which snaps to beats, bars or sections; so do arrows.
     * Practice settings, pin and delete show with Options. On phones it's a single bar that opens a sheet with every control.
     */
    let { editable, song, source, autoplay, chartInViewer, transpose = $bindable(), position = $bindable(), playing = $bindable(), countInClick = $bindable(), pinned, soundfonts, onTogglePin, onClose, onDeleteFile }: {
        editable: boolean, // pin and delete the file
        song: SongParams,
        source: PlayerSource, // an audio or MIDI file, or a chart's track
        autoplay: boolean, // play `source` once it loads
        chartInViewer: boolean, // `source` is the chart in the viewer, which follows it
        transpose: number, // the chart's key, shared with the viewer
        position: number, // seconds, for the viewer to follow a chart
        playing: boolean,
        countInClick: boolean | null, // while counting in: a click sounds now
        pinned: boolean,
        soundfonts: SoundfontChoice, // for MIDI files
        onTogglePin: () => void,
        onClose: () => void, // empty the player
        onDeleteFile: () => Promise<void>, // delete the audio or MIDI file from storage
    } = $props();

    let fileActions = $derived(editable && source.kind == 'file'); // pin and delete
    const player = untrack(() => new PlayerState(song, () => source, () => autoplay)); // until the player closes
    const transport = player.transport;
    let soundfont = $state(untrack(() => soundfonts.selected)); // kept from file to file
    let optionsOpen = $state(false);
    let sheetOpen = $state(false); // phones
    let confirmingDelete = $state<string | null>(null); // the path of the file asked about

    $effect(() => { position = transport.position; });
    $effect(() => { playing = player.playing; });
    $effect(() => { countInClick = transport.countInClick; });

    /** For the page: syncing a chart plays and moves the audio file */
    export const togglePlay = () => player.togglePlay();
    export const seek = (seconds: number) => transport.seekTo(seconds);

    let startLabel = $derived(transport.startPoint === null ? '' : player.snap.label(transport.startPoint));
    let playedPercent = $derived(transport.duration ? transport.position / transport.duration * 100 : 0);
    let playLabel = $derived(player.playing ? 'Pause (Space)' : 'Play (Space)');
    let backLabel = $derived(transport.startPoint === null ? 'Go to the beginning' : 'Go to the start point');

    /** Keys work anywhere on the page, except while typing */
    function onKeydown(event: KeyboardEvent) {
        if (isTyping(event) || event.ctrlKey || event.metaKey || event.altKey) return;
        if (event.code == 'Space') player.togglePlay();
        else if (!player.loaded) return;
        else if (event.key == 'ArrowLeft') transport.jumpTo(player.snap.step(transport.target, -1));
        else if (event.key == 'ArrowRight') transport.jumpTo(player.snap.step(transport.target, 1));
        else return;
        event.preventDefault();
    }

    /** A focused button would also take Space as a click */
    function onKeyup(event: KeyboardEvent) {
        if (event.code == 'Space' && !isTyping(event)) event.preventDefault();
    }

    function isTyping(event: KeyboardEvent): boolean {
        const target = event.target as HTMLElement;
        return ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable;
    }

    // The page scrolls clear of the player: one of the two bars is hidden, 0 px high
    let desktopHeight = $state(0);
    let phoneHeight = $state(0);
    $effect(() => {
        document.body.style.paddingBottom = `${desktopHeight + phoneHeight}px`;
        return () => { document.body.style.paddingBottom = ''; };
    });

    const iconButton = 'inline-flex shrink-0 items-center justify-center rounded-lg focus:outline-none focus:ring-4 focus:ring-primary-300';
    const outline = 'border border-gray-300 bg-white text-gray-900 hover:bg-gray-50';
    const sheetRow = 'min-h-[64px] justify-between border-b border-gray-200 py-2';
    const muted = 'text-gray-500 hover:bg-gray-100 hover:text-gray-900';
    const unitNames: Record<SnapUnit, string> = { none: 'None', beat: 'Beat', bar: 'Bar', section: 'Section' };
</script>

<svelte:window onkeydown={onKeydown} onkeyup={onKeyup} />

{#snippet playButton(size: string)}
    <button type="button" class="{iconButton} {size} bg-primary-700 text-white hover:bg-primary-800" disabled={!!player.loadError}
        onclick={() => player.togglePlay()} aria-label={playLabel} title={playLabel}>
        <Fa icon={player.playing ? faPause : faPlay} size="lg" />
    </button>
{/snippet}

{#snippet backButton(size: string)}
    <button type="button" class="{iconButton} {size} {outline}" disabled={!player.loaded} onclick={() => transport.goToStart()} aria-label={backLabel} title={backLabel}>
        <Fa icon={faBackwardStep} />
    </button>
{/snippet}

{#snippet timeline()}
    {#if player.view}
        <Timeline view={player.view} duration={transport.duration} position={transport.position} startPoint={transport.startPoint} {startLabel}
            loopRange={transport.loop ? transport.loopRange : null} waitingFor={transport.waitingFor} countInClick={transport.countInClick} snap={player.snap}
            onSetStart={time => transport.setStartPoint(time)} onSetLoop={(from, to) => transport.setLoop(from, to)} />
    {:else if player.loadError}
        <p class="flex-[1_1_360px] text-sm text-gray-600">
            Your browser can't play this file ({player.loadError}).
            {#if source.kind == 'file'}<a href={songFileUrl(song, source.file)} download={source.file.name} class="font-medium text-primary-800 hover:text-primary-900">Download it</a>{/if}
        </p>
    {:else}
        <p class="flex-[1_1_360px] text-sm text-gray-500">Loading…</p>
    {/if}
{/snippet}

{#snippet snapTo(layout = '')}
    {#if player.snapUnits.length}
        <SegmentedControl label="Snap to" options={player.snapUnits.map(unit => ({ value: unit, name: unitNames[unit] }))} bind:value={player.snapUnit} class={layout} />
    {/if}
{/snippet}

{#snippet closeButton(layout: string)}
    <button type="button" class="{iconButton} {layout} {muted}" onclick={onClose} aria-label="Close the player" title="Close the player"><Fa icon={faXmark} /></button>
{/snippet}

{#snippet deleteButton(layout: string)}
    <button type="button" aria-expanded={confirmingDelete == source.file.path} onclick={() => confirmingDelete = source.file.path}
        class="{iconButton} {layout} gap-2 border border-red-300 px-3 text-[13px] font-medium text-red-700 hover:bg-red-50">
        <Fa icon={faTrashCan} size="xs" />Delete
    </button>
{/snippet}

{#snippet confirmDelete()}
    {#if confirmingDelete == source.file.path}
        <DeleteConfirmRow name={source.file.name} onCancel={() => confirmingDelete = null} onConfirm={onDeleteFile} />
    {/if}
{/snippet}

<!-- From tablets up: the controls, then the options -->
<section aria-label="Player" bind:offsetHeight={desktopHeight}
    class="fixed inset-x-0 bottom-0 z-30 hidden flex-col border-t border-gray-200 bg-white md:flex">
    {@render confirmDelete()}
    <div class="flex flex-col gap-4 px-6 pb-[calc(16px+env(safe-area-inset-bottom))] pt-4">
        <div class="controls items-center gap-x-6 gap-y-4">
            <SourceLabel {source} class="[grid-area:source]" />
            <div class="flex items-center gap-3 [grid-area:transport]">
                {@render playButton('h-14 w-14')}
                {@render backButton('h-12 w-12')}
                <span class="w-[100px] text-center font-medium tabular-nums text-gray-900">
                    {formatTime(transport.position)} / {formatTime(transport.duration)}
                    {#if player.loaded?.kind == 'chart'}<span class="block text-[13px] font-normal text-gray-500">Bar {Math.min(player.barOf(transport.position), player.loaded.timeline.bars)} of {player.loaded.timeline.bars}</span>{/if}
                </span>
            </div>
            <div class="flex [grid-area:timeline]">{@render timeline()}</div>
            <div class="flex items-center gap-2 [grid-area:actions]">
                <ToggleButton on={transport.loop} onclick={() => transport.loop = !transport.loop} class="h-[42px] shrink-0 gap-2 px-4 text-sm"><Fa icon={faRepeat} size="sm" />Loop</ToggleButton>
                <ToggleButton on={optionsOpen} onclick={() => optionsOpen = !optionsOpen} class="relative h-[42px] shrink-0 gap-2 px-4 text-sm">
                    <Fa icon={faSliders} size="sm" />Options
                    {#if player.changed && !optionsOpen}
                        <span class="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-primary-700"><span class="sr-only">, a setting is changed</span></span>
                    {/if}
                </ToggleButton>
                {@render closeButton('ml-2 h-[42px] w-[42px]')}
            </div>
        </div>

        {#if optionsOpen}
            <div class="flex flex-wrap items-center gap-x-8 gap-y-3">
                {@render snapTo()}
                <PlayerSettings {player} {source} {chartInViewer} bind:transpose />
                <PlayerExtras {player} soundfonts={soundfonts.soundfonts} bind:soundfont />
                {#if fileActions}
                    <div class="ml-auto flex gap-2">
                        <PinButton {pinned} onToggle={onTogglePin} />
                        {@render deleteButton('h-9')}
                    </div>
                {/if}
            </div>
        {/if}
    </div>
</section>

<!-- Phones: one bar, which opens the sheet -->
<section aria-label="Player" bind:offsetHeight={phoneHeight}
    class="fixed inset-x-0 bottom-0 z-30 border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
    <span class="absolute -top-px left-0 h-[3px] bg-primary-700" style="width: {playedPercent}%"></span>
    <div class="flex items-center gap-1 py-3 pl-4 pr-2">
        {@render playButton('h-12 w-12')}
        <button type="button" class="ml-2 flex min-w-0 flex-1 flex-col gap-0.5 py-1 text-left" onclick={() => sheetOpen = true} aria-label="Open the player">
            <span class="w-full truncate text-[15px] font-medium text-gray-900">{source.file.name}</span>
            <span class="text-[13px] tabular-nums text-gray-500">{formatTime(transport.position)} / {formatTime(transport.duration)}</span>
        </button>
        <button type="button" class="{iconButton} h-11 w-11 text-gray-700" onclick={() => sheetOpen = true} aria-label="Open the player"><Fa icon={faChevronUp} /></button>
        {@render closeButton('h-11 w-11')}
    </div>
</section>

{#if sheetOpen}
    <BottomSheet label="Player" onClose={() => sheetOpen = false}>
        {#snippet corner()}{@render closeButton('h-11 w-11')}{/snippet}
        <SourceLabel {source} class="mt-1" />

        <div class="mt-6 flex flex-col">
            <div class="flex">{@render timeline()}</div>
            <div class="mt-2 flex justify-between text-[13px] tabular-nums text-gray-500">
                <span>{formatTime(transport.position)}</span><span>{formatTime(transport.duration)}</span>
            </div>
        </div>

        <div class="mt-4 flex items-center gap-2">
            {@render playButton('h-16 w-16')}
            {@render backButton('h-[52px] w-[52px]')}
            <span class="flex-1"></span>
            <ToggleButton on={transport.loop} onclick={() => transport.loop = !transport.loop} class="h-11 shrink-0 gap-2 text-sm"><Fa icon={faRepeat} size="sm" />Loop</ToggleButton>
        </div>

        <div class="mt-5 flex flex-col border-t border-gray-200">
            {@render snapTo(sheetRow)}
            <PlayerSettings {player} {source} {chartInViewer} bind:transpose itemClass={sheetRow} />
            <PlayerExtras {player} soundfonts={soundfonts.soundfonts} bind:soundfont itemClass={sheetRow} />
        </div>
        {#if fileActions}
            <div class="-mx-6 mt-5 flex flex-col">
                <div class="grid grid-cols-2 gap-2 px-6">
                    <PinButton {pinned} onToggle={onTogglePin} class="h-11 justify-center gap-2" />
                    {@render deleteButton('h-11')}
                </div>
                <div class="mt-3">{@render confirmDelete()}</div>
            </div>
        {/if}
    </BottomSheet>
{/if}

<style>
    /* Tablets: the file and its buttons, then the transport and timeline. Wide screens: one row */
    .controls {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) auto;
        grid-template-areas: 'source source actions' 'transport timeline timeline';
    }
    @media (min-width: 1280px) {
        .controls {
            grid-template-columns: minmax(0, 280px) auto minmax(0, 1fr) auto;
            grid-template-areas: 'source transport timeline actions';
        }
    }
</style>
