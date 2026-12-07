<script lang="ts">
    import { faChevronDown, faStopwatch } from '@fortawesome/free-solid-svg-icons';
    import Fa from 'svelte-fa';
    import type { SongFile } from '$lib/songFiles/songFile';
    import type { SyncContext } from './chartSync.svelte';
    import ChartMenu from './ChartMenu.svelte';

    /**
     * Sync: timestamp the chart's lines along its audio file. A chart that isn't synced with one offers the audio files next to it:
     * picking one syncs a copy of the chart with it (or opens the chart it has).
     */
    let { sync, on = false, plain = false, class: className, onToggle, onPick }: {
        sync: SyncContext,
        on?: boolean, // syncing
        plain?: boolean, // without an outline, in a bar of tools
        class: string, // size and layout
        onToggle: () => void, // with an audio file
        onPick: (audio: SongFile) => void, // without one
    } = $props();

    let menu = $state<{ x: number, y: number } | null>(null);

    function click(event: MouseEvent) {
        if (sync.audio) return onToggle();
        const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
        menu = { x: box.left, y: box.bottom + 4 };
    }
</script>

{#if sync.audio || sync.audioFiles.length}
    <button type="button" aria-pressed={sync.audio ? on : undefined} aria-haspopup={sync.audio ? undefined : 'menu'} aria-expanded={sync.audio ? undefined : !!menu}
        title={sync.audio ? `Sync the lines with ${sync.audio.name}` : 'Sync a copy with an audio file'} onclick={click}
        class="inline-flex items-center rounded-lg border text-[13px] font-medium focus:outline-none focus:ring-4 focus:ring-primary-300 {className}
            {on ? 'border-primary-300 bg-primary-100 text-primary-900' : plain ? 'border-transparent text-gray-900 hover:bg-gray-100' : 'border-gray-300 bg-white text-gray-900 hover:bg-gray-50'}">
        <Fa icon={faStopwatch} size="xs" />
        <span class="inline-flex items-center gap-1.5">Sync{#if !sync.audio}<Fa icon={faChevronDown} size="xs" />{/if}</span>
    </button>
{/if}

{#if menu}
    <ChartMenu x={menu.x} y={menu.y} label="Sync a copy with" heading="Sync a copy with" onClose={() => menu = null}
        items={sync.audioFiles.map(({ file, chart }) => ({ label: file.name, note: chart ? 'Open' : undefined, run: () => onPick(file) }))} />
{/if}
