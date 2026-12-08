<script lang="ts">
  import { Button, Datepicker, Textarea, Toggle, Toolbar } from 'flowbite-svelte';
  import type { NewInteraction } from '$lib/api/live';
  import { InteractionSender } from '$lib/db/entities/live';

  /** An update on the gig: what the band or the venue said, and when */
  let { busy, onPost }: {
    busy: boolean,
    onPost: (interaction: NewInteraction) => Promise<boolean>, // whether it was posted
  } = $props();

  let note = $state('');
  let fromVenue = $state(false);
  let date = $state(new Date());
  const from = $derived(fromVenue ? InteractionSender.VENUE : InteractionSender.BAND);

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    const posted = await onPost({ date: date.toISOString(), from, note });
    if (posted) note = '';
  }
</script>

<form onsubmit={submit}>
  <Textarea class="mb-8" placeholder="Post an update" bind:value={note} disabled={busy}>
    <div slot="footer" class="flex items-center justify-between gap-3 flex-wrap">
      <Toolbar embedded class="gap-3">
        <Toggle bind:checked={fromVenue} class="leading-9">
          <svelte:fragment slot="offLabel"><span class={fromVenue ? 'text-gray-500' : ''}>band</span></svelte:fragment>
          <span class={fromVenue ? '' : 'text-gray-500'}>venue</span>
        </Toggle>
        <span class="mr-5"></span>
        <div style="min-width:250px">
          <Datepicker bind:value={date} />
        </div>
      </Toolbar>
      <Button type="submit" disabled={busy || note.trim().length == 0}>Post update</Button>
    </div>
  </Textarea>
</form>
