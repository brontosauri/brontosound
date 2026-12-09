<script lang="ts">
  import { onMount } from 'svelte';
  import { invalidate } from '$app/navigation';
  import { Button } from 'flowbite-svelte';
  import { DownloadOutline, GithubSolid } from 'flowbite-svelte-icons';
  import SectionCard from '$lib/components/SectionCard.svelte';
  import { bandBacklineUrl } from '$lib/urls';
  import LivePageSketch from './LivePageSketch.svelte';
  import LiveSession from './LiveSession.svelte';
  import Backups from './Backups.svelte';

  let { data } = $props();

  const repository = 'https://github.com/brontosauri/brontosound-backline';
  const howToGet = 'For advanced users for now: there is no installer yet, you build it from its source code.';

  // Shows by itself when Backline goes live, and when it stops
  onMount(() => {
    const polling = setInterval(() => invalidate('backline:live'), 5000);
    return () => clearInterval(polling);
  });
</script>

<p class="-mt-2 mb-8 text-gray-600">Brontosound's own DAW that plays your shows. Join the live session from your phone or tablet.</p>

{#if data.live}
  <LiveSession live={data.live} href={bandBacklineUrl(data.band.handle)} />
  <div class="grid gap-6 [grid-template-columns:repeat(auto-fill,minmax(300px,1fr))]">
    <SectionCard title="Get Backline" icon={DownloadOutline} href={repository} action="Backline on GitHub" description={howToGet} footer="" />
  </div>
{:else}
  <section aria-label="Live session" class="flex flex-col items-center gap-4 rounded-lg border border-gray-200 px-5 py-8 text-center sm:px-6 sm:py-14">
    <LivePageSketch />
    <h2 class="mt-2 text-xl font-bold text-gray-900">Nothing is live right now</h2>
    <p class="max-w-md text-gray-600">{howToGet}</p>
    <Button href={repository} target="_blank" rel="noopener" color="light" class="mt-2 gap-2 max-sm:w-full"><GithubSolid class="h-5 w-5" />Backline on GitHub</Button>
  </section>
{/if}

{#if data.backups.length}
  <Backups backups={data.backups} />
{/if}
