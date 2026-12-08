<script lang="ts">
    import { formatDate } from '$lib/ui/dates';
    import { page } from '$app/state';
    import type { Gig } from '$lib/api/live';
    import { buildGigUrl } from '$lib/urls';
    import { startGigDrag } from './gigDrag';

    let { gig, movable }: { gig: Gig, movable: boolean } = $props(); // movable: dragged to another column

    let dragging = $state(false);

    const interactionCount = $derived(gig.interactions.length);
    const lastInteractionDate = $derived(gig.interactions.at(-1)?.date); // they come by date
</script>

<a
    href={buildGigUrl(page.params.handle ?? '', gig)}
    draggable={movable}
    ondragstart={(e) => { startGigDrag(e, gig.id); dragging = true; }}
    ondragend={() => (dragging = false)}
    class:opacity-50={dragging}
    class:cursor-grab={movable}
    class="flex flex-col gap-0.5 rounded-lg border border-gray-200 bg-white px-4 py-3.5 text-gray-900 hover:border-primary-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-800"
>
    <h3 class="text-[15px] font-bold leading-snug [overflow-wrap:anywhere]">{gig.venue.name}</h3>
    <span class="text-sm text-gray-600 [overflow-wrap:anywhere]">{gig.name}</span>
    {#if gig.note}
        <p class="mt-2 line-clamp-2 text-[13px] text-gray-500">{gig.note}</p>
    {/if}
    {#if lastInteractionDate}
        <div class="mt-3 flex justify-between gap-2 border-t border-gray-200 pt-2.5 text-xs text-gray-500">
            <span>{interactionCount} {interactionCount === 1 ? 'interaction' : 'interactions'}</span>
            <span>{formatDate(lastInteractionDate)}</span>
        </div>
    {/if}
</a>
