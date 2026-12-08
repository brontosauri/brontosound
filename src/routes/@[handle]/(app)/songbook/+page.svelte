<script lang="ts">
    import { formatDate, formatDateTime } from '$lib/ui/dates';
  import { onMount } from 'svelte';
  import { Table, TableBody, TableBodyCell, TableBodyRow, TableHead, TableHeadCell, Badge, Spinner, Button, Input, Alert } from 'flowbite-svelte';
  import { faMusic, faPlus, faRotate, faChevronDown, faChevronUp } from '@fortawesome/free-solid-svg-icons';
  import Fa from 'svelte-fa';
  import slugify from 'slugify';

  import { api } from '$lib/api';
  import type { NewSong, Song } from '$lib/api/songbook';
  import { reconcileSongs } from '$lib/files/songs';
  import { Changes } from '$lib/ui/changes.svelte';
  import { bandAppUrl } from '$lib/urls';
  import { can } from '$lib/auth/permissions';
  import PageTitle from '$lib/components/PageTitle.svelte';
  import EmptyState from '$lib/components/EmptyState.svelte';
  import NewSongForm from './NewSongForm.svelte';
  import DeletedSongs from './DeletedSongs.svelte';

  let { data } = $props();
  const canEdit = $derived(can(data, 'songbook.write'));
  const band = $derived({ band: data.band.id });
  // From the load, then updated here as songs change and storage syncs
  let songs = $derived(data.songs);
  let songsFolder = $derived(data.songsFolder);

  // Songs are linked to storage folders by folder name
  let reconciled = $derived(reconcileSongs(songs, songsFolder.folders));
  // Folders with no song yet, as editable new songs
  // $state, not $derived: the rows are edited in place, which needs a deep proxy
  // eslint-disable-next-line svelte/prefer-writable-derived
  let newSongs = $state<NewSong[]>([]);
  $effect(() => {
    newSongs = reconciled.newFolders.map(folder => ({ title: folder, artist: '', folder }));
  });

  const changes = new Changes();
  let showNewSongForm = $state(false);
  let showDeletedSongs = $state(false);

  /** Run a Songbook change, then sync with remote storage so folders and songs line up again */
  function update(failure: string, change: () => Promise<unknown>) {
    return changes.run(failure, async () => {
      await change();
      songsFolder = await api('POST /bands/[band]/songs/sync', { params: band });
    });
  }

  const sync = () => update("Sync with remote storage failed", async () => {});

  const addSong = (song: NewSong) => update("Failed to add the song", async () => {
    songs = [...songs, await api('POST /bands/[band]/songs', { params: band, body: song })];
  });

  const createSong = (title: string, artist: string) => {
    showNewSongForm = false;
    return addSong({ title, artist });
  };

  const recreateFolder = (song: Song) => update("Failed to re-create the folder",
    () => api('PUT /bands/[band]/songs/[song]/folder', { params: { ...band, song: song.id } }));

  const deleteSong = (song: Song) => update("Failed to delete song", async () => {
    await api('DELETE /bands/[band]/songs/[song]', { params: { ...band, song: song.id } });
    songs = songs.filter(s => s.id !== song.id);
  });

  const syncAfterSeconds = 180;
  onMount(() => {
    if ((Date.now() - new Date(songsFolder.synced ?? 0).getTime()) / 1000 > syncAfterSeconds) sync();
  });

  function syncedAgo(date: string | null) {
    if (!date) return "Never synced";
    const minutes = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
    if (minutes < 1) return "Synced just now";
    if (minutes < 60) return `Synced ${minutes} minute${minutes == 1 ? '' : 's'} ago`;
    return `Synced ${formatDateTime(date)}`;
  }

  const buildSongURL = (song: Song) => bandAppUrl(data.band.handle, `/songbook/${song.id}/${slugify(song.title)}`);
</script>

<PageTitle title="Songbook">
  {#snippet actions()}
    <span class="text-sm text-gray-500">{changes.busy ? "Syncing…" : syncedAgo(songsFolder.synced)}</span>
    <Button color="alternative" disabled={changes.busy} onclick={sync}>
      {#if changes.busy}<Spinner size="4" class="me-2" />{:else}<Fa icon={faRotate} class="me-2" />{/if}Sync storage
    </Button>
    {#if canEdit && reconciled.existing.length > 0}
      <Button onclick={() => showNewSongForm = !showNewSongForm}><Fa icon={faPlus} class="me-2" />New song</Button>
    {/if}
  {/snippet}
</PageTitle>

{#if changes.error}
  <Alert color="red" class="mb-4">{changes.error}</Alert>
{/if}

{#if showNewSongForm}
  <div class="mb-6 rounded-lg border border-gray-200 p-6">
    <NewSongForm songsFolder={songsFolder.path} busy={changes.busy} onCreate={createSong} />
  </div>
{/if}

<Table hoverable={reconciled.existing.length > 0}>
  <TableHead>
    <TableHeadCell>Song name</TableHeadCell>
    <TableHeadCell>Artist</TableHeadCell>
    <TableHeadCell>Added</TableHeadCell>
    <TableHeadCell>Tags</TableHeadCell>
  </TableHead>
  <TableBody>
    {#each reconciled.existing as song (song.id)}
      <TableBodyRow>
        <TableBodyCell><a href={buildSongURL(song)} class="text-gray-900 hover:text-primary-800">{song.title}</a></TableBodyCell>
        <TableBodyCell class="font-normal text-gray-600">{song.artist}</TableBodyCell>
        <TableBodyCell class="font-normal text-gray-600">{formatDate(song.added)}</TableBodyCell>
        <TableBodyCell>
          {#each song.tags as tag (tag)}
            <Badge class="mr-2">{tag}</Badge>
          {/each}
        </TableBodyCell>
      </TableBodyRow>
    {:else}
      <TableBodyRow>
        <TableBodyCell colspan={4}>
          <EmptyState icon={faMusic} title="There are no songs in your Songbook yet">
            {#if canEdit}
              <p class="text-sm font-normal text-gray-600">Create your first song here. Already have song folders in your storage? Sync storage and they will show up under New songs.</p>
              <div class="mt-3 w-full font-normal"><NewSongForm songsFolder={songsFolder.path} busy={changes.busy} onCreate={createSong} /></div>
            {/if}
          </EmptyState>
        </TableBodyCell>
      </TableBodyRow>
    {/each}
  </TableBody>
</Table>

<!-- Adding and removing songs: editors only -->
{#if canEdit && newSongs.length > 0}
  <h2 class="mb-2 mt-14 text-4xl font-bold text-gray-900">New songs</h2>
  <p class="mb-4 text-sm text-gray-700">These folders were found in your storage, but are not yet in your Songbook: add them!</p>
  <Table>
    <TableHead>
      <TableHeadCell>Storage path</TableHeadCell>
      <TableHeadCell class="px-2">Song name</TableHeadCell>
      <TableHeadCell class="px-2">Artist</TableHeadCell>
      <TableHeadCell class="w-px"><span class="sr-only">Add</span></TableHeadCell>
    </TableHead>
    <TableBody>
      {#each newSongs as newSong (newSong.folder)}
        <TableBodyRow>
          <TableBodyCell class="font-mono font-normal text-gray-700">{songsFolder.path}/{newSong.folder}</TableBodyCell>
          <TableBodyCell class="px-2"><Input aria-label="Song name" class="min-w-40" bind:value={newSong.title} disabled={changes.busy} /></TableBodyCell>
          <TableBodyCell class="px-2"><Input aria-label="Artist" class="min-w-40" placeholder="Artist" bind:value={newSong.artist} disabled={changes.busy} /></TableBodyCell>
          <TableBodyCell class="w-px py-3 pl-2"><Button disabled={changes.busy} onclick={() => addSong(newSong)}><Fa icon={faPlus} class="me-2" />Add</Button></TableBodyCell>
        </TableBodyRow>
      {/each}
    </TableBody>
  </Table>
{/if}

{#if canEdit && reconciled.deleted.length > 0}
  <button class="mt-10 inline-flex items-center gap-2 py-2 text-sm text-gray-500 hover:text-gray-700" onclick={() => showDeletedSongs = !showDeletedSongs}>
    <Fa icon={showDeletedSongs ? faChevronUp : faChevronDown} size="xs" />
    {showDeletedSongs ? 'Hide' : 'Show'} {reconciled.deleted.length} deleted song{reconciled.deleted.length == 1 ? '' : 's'}
  </button>
  {#if showDeletedSongs}
    <h2 class="mb-2 mt-4 text-4xl font-bold text-gray-900">Deleted songs</h2>
    <p class="mb-1 text-sm text-gray-700">These songs are in your Songbook, but their folder was not found in your storage. If this is unexpected, check your storage settings.</p>
    <p class="mb-4 text-sm text-gray-500"><strong class="font-medium text-gray-700">Re-create folder</strong> makes an empty folder for the song in your storage. <strong class="font-medium text-gray-700">Delete</strong> removes the song from your Songbook for good.</p>
    <DeletedSongs songs={reconciled.deleted} busy={changes.busy} onRecreate={recreateFolder} onDelete={deleteSong} />
  {/if}
{/if}
