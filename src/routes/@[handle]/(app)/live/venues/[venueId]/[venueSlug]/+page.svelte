<script lang="ts">
  import { Button, Heading, Table, TableBody, TableBodyCell, TableBodyRow, TableHead, TableHeadCell } from 'flowbite-svelte';
  import { api } from '$lib/api';
  import type { NewGig, Place, VenueLink } from '$lib/api/live';
  import EditableTextBox from '$lib/components/EditableTextBox.svelte';
  import PlaceholderBox from '$lib/components/PlaceholderBox.svelte';
  import VenueMap from '$lib/components/maps/VenueMap.svelte';
  import { formatDate } from '$lib/ui/dates';
  import { GIG_STATUS_NAMES } from '$lib/bands/gigs';
  import { locationLatLng } from '$lib/maps/place';
  import { buildGigUrl } from '$lib/urls';
  import { Changes } from '$lib/ui/changes.svelte';
  import { can } from '$lib/auth/permissions';
  import NewGigForm from './NewGigForm.svelte';
  import VenueLinks from './VenueLinks.svelte';

  let { data } = $props();
  const canEdit = $derived(can(data, 'live.write'));
  // From the load, then updated here as they change
  let venue = $derived(data.venue);
  let gigs = $derived(data.gigs);
  const where = $derived({ band: data.band.id, venue: venue.id });
  const venueLatLng = $derived(venue.location ? locationLatLng(venue.location) : null);

  const changes = new Changes();
  let addingGig = $state(false);

  const saveNote = (note: string) => changes.run("Couldn't save the note", async () => {
    venue = await api('PATCH /bands/[band]/venues/[venue]', { params: where, body: { note } });
  });

  const savePlace = (place: Place) => changes.run("Couldn't save the place", async () => {
    venue = await api('PUT /bands/[band]/venues/[venue]/place', { params: where, body: place });
  });

  const removeLink = (link: VenueLink) => changes.run("Couldn't remove the link", async () => {
    await api('DELETE /bands/[band]/venues/[venue]/links/[link]', { params: { ...where, link: link.id } });
    venue = { ...venue, links: venue.links.filter((other) => other.id !== link.id) };
  });

  const addGig = (gig: Pick<NewGig, 'name' | 'status' | 'note' | 'date'>) => changes.run("Couldn't add the gig", async () => {
    const added = await api('POST /bands/[band]/gigs', { params: { band: data.band.id }, body: { ...gig, venue: venue.id } });
    gigs = [...gigs, added];
    addingGig = false;
  });
</script>

<div class="grid md:grid-cols-2 gap-2 mb-5" style="min-height:300px;">
  <div class="map mb-5" style="width:100%; height: 100%; min-height:300px;">
    <VenueMap config={data.safeHerdSettings.maps} location={venueLatLng} onSave={canEdit ? savePlace : undefined} />
  </div>
  <div class="venueNote" style="min-height:200px;">
    <EditableTextBox content={venue.note} editingDisabled={changes.busy} editable={canEdit} handleSave={saveNote} height="100%"/>
  </div>
</div>

<VenueLinks links={venue.links} onRemove={canEdit ? removeLink : undefined} />

{#if changes.error}
  <p role="alert" class="mb-4 text-sm text-red-700">{changes.error}</p>
{/if}

<Heading tag="h2" class="mb-3">Gigs</Heading>

{#if addingGig}
  <NewGigForm venueName={venue.name} busy={changes.busy} onCreate={addGig} onCancel={() => addingGig = false} />
{:else if gigs.length == 0}
  <PlaceholderBox>
    {#if canEdit}
      <p class="mb-3">You never performed here 😢. Add a new gig if you did so in the past, or if you want to ask {venue.name} for the future!</p>
      <Button onclick={() => addingGig = true}>Add a past or future gig</Button>
    {:else}
      <p>You never performed here 😢</p>
    {/if}
  </PlaceholderBox>
{:else if canEdit}
  <Button onclick={() => addingGig = true} class="mt-5 mb-3">Add a past or future gig</Button>
{/if}

{#if gigs.length > 0}
  <Table hoverable={true}>
    <TableHead>
      <TableHeadCell>Gig Name</TableHeadCell>
      <TableHeadCell>Status</TableHeadCell>
      <TableHeadCell>Added</TableHeadCell>
      <TableHeadCell>Note</TableHeadCell>
    </TableHead>
    <TableBody>
      {#each gigs as gig (gig.id)}
        <TableBodyRow>
          <TableBodyCell><a href={buildGigUrl(data.band.handle, gig)}>{gig.name}</a></TableBodyCell>
          <TableBodyCell>{GIG_STATUS_NAMES[gig.status]}</TableBodyCell>
          <TableBodyCell>{formatDate(gig.added)}</TableBodyCell>
          <TableBodyCell>{gig.note}</TableBodyCell>
        </TableBodyRow>
      {/each}
    </TableBody>
  </Table>
{/if}
