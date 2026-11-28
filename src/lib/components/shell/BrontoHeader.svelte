<script lang="ts">
  // The same everywhere: the herd, to Home; your avatar, to your profile
  import { Button } from 'flowbite-svelte'
  import { page } from '$app/state';
  import Fa from 'svelte-fa';
  import { faBars } from '@fortawesome/free-solid-svg-icons';
  import UserAvatar from '$lib/components/UserAvatar.svelte';

  export let isMobile: boolean = false;
  export let sidebarComponent: { toggleDrawer: () => void } | undefined = undefined;
</script>


<header class="relative z-10 flex h-16 items-center justify-between gap-4 bg-charcoal px-6 shadow-header">
  <div class="flex items-center gap-3">
    {#if (isMobile && sidebarComponent)}
      <button type="button" class="text-white" aria-label="Open menu" on:click={sidebarComponent.toggleDrawer}>
        <Fa icon={faBars} />
      </button>
    {/if}
    <a href={page.data.brontoSession ? '/home' : '/'} class="inline-flex items-center gap-3 whitespace-nowrap text-xl font-medium text-white">
      <img src="/bronto.png" class="h-9 w-9 invert" alt="" />
      {page.data.herdName}
    </a>
  </div>
  {#if page.data.brontoSession}
    <a href="/me" aria-label="Your profile"><UserAvatar /></a>
  {:else}
    <Button size="sm" href="/signin">Sign in</Button>
  {/if}
</header>

<slot />
