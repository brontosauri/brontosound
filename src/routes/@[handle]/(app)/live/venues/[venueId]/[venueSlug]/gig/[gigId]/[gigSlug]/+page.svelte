<script lang="ts">
  import { Heading, Input, Label, Select, Spinner } from 'flowbite-svelte';
  import { api } from '$lib/api';
  import type { GigChanges, NewInteraction } from '$lib/api/live';
  import { Changes } from '$lib/ui/changes.svelte';
  import EditableTextBox from '$lib/components/EditableTextBox.svelte';
  import { CurrencyCode } from '$lib/bands/currencyCodes';
  import type { LiveGigStatus } from '$lib/db/entities/live';
  import { GIG_STATUS_ITEMS } from '$lib/bands/gigs';
  import { can } from '$lib/auth/permissions';
  import GigInteractionCard from './GigInteractionCard.svelte';
  import NewInteractionForm from './NewInteractionForm.svelte';

  let { data } = $props();
  const canEdit = $derived(can(data, 'live.write'));
  // From the load, then updated here as it changes
  let gig = $derived(data.gig);
  const where = $derived({ band: data.band.id, gig: gig.id });
  const newestFirst = $derived(gig.interactions.toReversed());

  const changes = new Changes();

  const change = (gigChanges: GigChanges) => changes.run("Couldn't save the gig", async () => {
    gig = await api('PATCH /bands/[band]/gigs/[gig]', { params: where, body: gigChanges });
  });

  const post = (interaction: NewInteraction) => changes.run("Couldn't post the update", async () => {
    const posted = await api('POST /bands/[band]/gigs/[gig]/interactions', { params: where, body: interaction });
    gig = { ...gig, interactions: [...gig.interactions, posted] };
  });

  function changeStatus(event: Event) {
    const status = (event.target as HTMLSelectElement).value as LiveGigStatus;
    return change({ status });
  }

  /** The amount asked, in euros; none when cleared */
  function changeProposedFee(event: Event) {
    const amount = (event.target as HTMLInputElement).valueAsNumber;
    const proposedFee = isNaN(amount) ? null : { amount, currency: CurrencyCode.EUR };
    return change({ proposedFee });
  }

  /** Escape puts back the amount saved */
  function restoreProposedFee(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;
    const input = event.target as HTMLInputElement;
    input.value = gig.proposedFee ? String(gig.proposedFee.amount) : '';
    input.blur();
  }
</script>

<div class="busyContainer" style="text-align: right;">
  {#if changes.busy}
    <Spinner style="height: 1rem;"/>
  {:else}
    <p style="display: block; height:1.5rem;">&nbsp;</p>
  {/if}
</div>

{#if changes.error}
  <p role="alert" class="mb-4 text-sm text-red-700">{changes.error}</p>
{/if}

<div class="gigData mb-10">
  <div class="gigData grid gap-6 mb-6 md:grid-cols-2">
    <div>
      <Label for="gigStatus" class="mb-2">Status</Label>
      <Select id="gigStatus" items={GIG_STATUS_ITEMS} value={gig.status} disabled={changes.busy || !canEdit} onchange={changeStatus} />
    </div>
    <div>
      <Label for="proposedFee" class="mb-2">We asked (EUR)</Label>
      <Input type="number" step="0.01" min="0" id="proposedFee" placeholder="500" value={gig.proposedFee?.amount ?? null}
        disabled={!canEdit} onkeydown={restoreProposedFee} onchange={changeProposedFee} />
    </div>
  </div>

  <EditableTextBox content={gig.note} editingDisabled={changes.busy} editable={canEdit} handleSave={(note: string) => change({ note })} />
</div>

<Heading tag="h2" class="mb-3">Interactions</Heading>
<div class="gigInteractions">
  {#if canEdit}
    <NewInteractionForm busy={changes.busy} onPost={post} />
  {/if}

  <div class="interactionCards">
    {#each newestFirst as interaction (interaction.id)}
      <GigInteractionCard {interaction} />
    {/each}
  </div>
</div>

<style>
  .interactionCards {
      width: 100%;
      text-align: center;
  }
</style>
