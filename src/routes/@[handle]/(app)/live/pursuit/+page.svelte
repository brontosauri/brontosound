<script lang="ts">
    import { api } from '$lib/api';
    import type { Gig } from '$lib/api/live';
    import { GIG_STATUS_NAMES, PURSUIT_COLUMNS, type PursuitColumn } from '$lib/bands/gigs';
    import { can } from '$lib/auth/permissions';
    import GigPursuitColumn from './GigPursuitColumn.svelte';

    let { data } = $props();
    const canMove = $derived(can(data, 'live.write'));

    let gigs = $derived(data.gigs);
    let moveError = $state('');

    const gigsIn = (column: PursuitColumn) => gigs.filter((gig) => column.statuses.includes(gig.status));

    function replace(gig: Gig) {
        gigs = gigs.map((g) => g.id === gig.id ? gig : g);
    }

    /** Moves the gig on the board at once, then saves; puts it back if saving fails. */
    async function moveGig(gigId: number, column: PursuitColumn) {
        const gig = gigs.find((g) => g.id === gigId);
        if (!gig || column.statuses.includes(gig.status)) return;

        const status = column.statuses[0];
        replace({ ...gig, status });
        moveError = '';
        try {
            await api('PATCH /bands/[band]/gigs/[gig]', { params: { band: data.band.id, gig: gigId }, body: { status } });
        } catch (error) {
            replace(gig);
            moveError = `Couldn't move ${gig.venue.name}, ${gig.name}: ${(error as Error).message}`;
        }
    }
</script>

{#if moveError}
    <p role="alert" class="mb-4 text-sm text-red-700">{moveError}</p>
{/if}

<div class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
    {#each PURSUIT_COLUMNS as column (column.statuses[0])}
        <GigPursuitColumn
            title={GIG_STATUS_NAMES[column.statuses[0]]}
            gigs={gigsIn(column)}
            needsUs={column.needsUs}
            onDropGig={canMove ? (gigId) => moveGig(gigId, column) : undefined}
        />
    {/each}
</div>
