<script lang="ts">
    import { faRotate } from '@fortawesome/free-solid-svg-icons';
    import { Button, Spinner } from 'flowbite-svelte';
    import Fa from 'svelte-fa';

    /** Reads external storage again. A spinner takes the button's place while `busy`: same size, so nothing around it moves. */
    let { label, busy, onSync }: { label: string, busy: boolean, onSync: () => void } = $props();
</script>

{#if busy}
    <span class="inline-flex size-[42px] shrink-0 items-center justify-center"><Spinner size="5" aria-label="Syncing" /></span>
{:else}
    <Button color="alternative" class="size-[42px] shrink-0 !p-0" aria-label={label} title={label} onclick={onSync}><Fa icon={faRotate} /></Button>
{/if}
