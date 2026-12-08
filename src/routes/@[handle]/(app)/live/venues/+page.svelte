<script lang="ts">
    import { formatDate } from '$lib/ui/dates';
    import { api } from '$lib/api';
    import { buildVenueUrl } from '$lib/urls';
    import { Changes } from '$lib/ui/changes.svelte';
    import { can } from '$lib/auth/permissions';
    import { Button, Table, TableBody, TableBodyCell, TableBodyRow, TableHead, TableHeadCell, Input, Spinner } from 'flowbite-svelte';
    import { CirclePlusOutline } from 'flowbite-svelte-icons';

    let { data } = $props();
    let venues = $derived(data.venues);
    const canEdit = $derived(can(data, 'live.write'));

    const changes = new Changes();
    let newVenueName = $state('');

    function addNewVenue(event: SubmitEvent) {
      event.preventDefault();
      return changes.run("Couldn't add the venue", async () => {
        const venue = await api('POST /bands/[band]/venues', { params: { band: data.band.id }, body: { name: newVenueName } });
        venues = [...venues, venue];
        newVenueName = '';
      });
    }

    const famousVenues = ["The Cavern Club", "Wembley", "Madison Square Garden", "Sydney Opera House", "Red Rocks Amphitheatre", "San Siro", "Forum di Assago", "Alcatraz", "The Fillmore", "The Troubadour", "The Royal Albert Hall", "The Hollywood Bowl", "The O2 Arena"];
    const placeholder = famousVenues[Math.floor(Math.random() * famousVenues.length)];
  </script>

<div class="busyContainer">
  {#if changes.busy}
    <Spinner class="mt-2" />
  {:else}
    <p class="mt-2">&nbsp;</p>
  {/if}
</div>

<Table hoverable={true}>
  <TableHead>
    <TableHeadCell>Venue Name</TableHeadCell>
    <TableHeadCell>Added</TableHeadCell>
  </TableHead>
  <TableBody>
    {#each venues as venue (venue.id)}
      <TableBodyRow>
        <TableBodyCell>
          <a href={buildVenueUrl(data.band.handle, venue)}>
            {venue.name}
          </a>
        </TableBodyCell>
        <TableBodyCell>{formatDate(venue.added)}</TableBodyCell>
      </TableBodyRow>
    {/each}
  </TableBody>
</Table>

{#if canEdit}
<div>
  <form onsubmit={addNewVenue} class="newVenueForm">
    <Input class="mt-2" {placeholder} bind:value={newVenueName} />
    <span class="newVenueButton" title="Add new venue"><Button type="submit" class="mt-2" color="primary" disabled={changes.busy || newVenueName.trim().length == 0}><CirclePlusOutline /></Button></span>
  </form>
  {#if changes.error}
    <p role="alert" class="mt-2 text-sm text-red-700">{changes.error}</p>
  {/if}
</div>
{/if}

<style>
  .busyContainer {
    text-align: right;
    margin-bottom: .5em;
  }

  .newVenueForm {
    display: flex;
    flex-direction: row;
    max-width: 800px;
    margin-top: 1em;
  }

  .newVenueButton {
    margin-left: 1em;
  }
</style>
