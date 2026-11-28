<script lang="ts">
    // The signed-in user's picture on a charcoal disc; `faUser` until they have one
    import Fa from 'svelte-fa';
    import { faUser } from '@fortawesome/free-solid-svg-icons';
    import { page } from '$app/state';

    let { size = 'md' }: { size?: 'md' | 'lg' } = $props();
    const discs = { md: 'h-9 w-9 text-2xl', lg: 'h-[72px] w-[72px] text-5xl' };
    let src = $derived(page.data.brontoSession?.user.avatar ?? page.data.brontoSession?.auth?.user?.image);
</script>

<span class="{discs[size]} flex shrink-0 items-end justify-center overflow-hidden rounded-full bg-charcoal-raised text-stone-200">
    {#if src}
        <img {src} class="h-full w-full object-cover" alt="" />
    {:else}
        <Fa icon={faUser} />
    {/if}
</span>
