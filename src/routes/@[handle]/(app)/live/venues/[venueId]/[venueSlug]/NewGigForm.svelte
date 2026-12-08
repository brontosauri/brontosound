<script lang="ts">
    import { Button, Input, Label, Select, Textarea } from 'flowbite-svelte';
    import type { NewGig } from '$lib/api/live';
    import { LiveGigStatus } from '$lib/db/entities/live';
    import { GIG_STATUS_ITEMS } from '$lib/bands/gigs';

    /** A new gig at the venue, dated today */
    let { venueName, busy, onCreate, onCancel }: {
        venueName: string,
        busy: boolean,
        onCreate: (gig: Pick<NewGig, 'name' | 'status' | 'note' | 'date'>) => Promise<unknown>,
        onCancel: () => void,
    } = $props();

    let name = $state('');
    let status = $state(LiveGigStatus.NEW);
    let note = $state('');

    async function submit(event: SubmitEvent) {
        event.preventDefault();
        await onCreate({ name: name.trim(), status, note, date: new Date().toISOString() });
    }
</script>

<form onsubmit={submit} class="mb-3">
    <div class="mb-6 grid gap-6 md:grid-cols-2">
        <div>
            <Label for="gigName" class="mb-2">Gig name</Label>
            <Input type="text" id="gigName" placeholder="Summer season shows" bind:value={name} required disabled={busy} />
        </div>
        <div>
            <Label for="gigStatus" class="mb-2">Status</Label>
            <Select id="gigStatus" items={GIG_STATUS_ITEMS} bind:value={status} disabled={busy} />
        </div>
    </div>
    <div class="mb-6">
        <Label for="gigNote" class="mb-2">Note <i>(optional)</i></Label>
        <Textarea id="gigNote" placeholder="{venueName} is hosting a 80s themed event. We want to perform" bind:value={note} disabled={busy} />
    </div>
    <Button type="submit" disabled={busy}>Add</Button>
    <Button color="light" onclick={onCancel}>Cancel</Button>
</form>
