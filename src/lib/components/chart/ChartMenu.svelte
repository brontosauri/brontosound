<script lang="ts" module>
    export type MenuItem =
        | { label: string, keys?: string, note?: string, checked?: boolean, run: () => void }
        | 'separator';
</script>

<script lang="ts">
    import { faCheck } from '@fortawesome/free-solid-svg-icons';
    import Fa from 'svelte-fa';

    /** The editor's menus, at the pointer or under a button. Escape or a click elsewhere closes it. */
    let { x, y, label, heading, items, onClose }: {
        x: number,
        y: number,
        label: string,
        heading?: string, // shown over the items
        items: MenuItem[],
        onClose: () => void,
    } = $props();

    let menu = $state<HTMLDivElement>();
    // Kept inside the window
    let left = $derived(Math.min(x, (typeof window == 'undefined' ? x : window.innerWidth) - (menu?.offsetWidth ?? 0) - 8));
    let top = $derived(Math.min(y, (typeof window == 'undefined' ? y : window.innerHeight) - (menu?.offsetHeight ?? 0) - 8));
    let hasChecks = $derived(items.some(item => item != 'separator' && item.checked !== undefined));

    function run(item: Exclude<MenuItem, 'separator'>) {
        onClose();
        item.run();
    }
</script>

<svelte:window onpointerdown={event => !menu?.contains(event.target as Node) && onClose()} onkeydown={event => event.key == 'Escape' && onClose()} onblur={onClose} />

<div bind:this={menu} role="menu" aria-label={label} tabindex="-1" oncontextmenu={event => event.preventDefault()}
    class="fixed z-50 min-w-[220px] rounded-lg border border-gray-200 bg-white p-1 shadow-lg" style="left: {left}px; top: {top}px">
    {#if heading}<div class="px-2.5 pb-1 pt-1.5 text-[13px] font-medium text-gray-500">{heading}</div>{/if}
    {#each items as item, i (i)}
        {#if item == 'separator'}
            <div role="separator" class="mx-1.5 my-1 h-px bg-gray-200"></div>
        {:else}
            <button type="button" role={item.checked === undefined ? 'menuitem' : 'menuitemcheckbox'} aria-checked={item.checked}
                class="flex min-h-[34px] w-full items-center gap-2 rounded-md px-2.5 text-left text-sm text-gray-900 hover:bg-gray-100" onclick={() => run(item)}>
                {#if hasChecks}<span class="w-4 text-primary-700 {item.checked ? '' : 'invisible'}"><Fa icon={faCheck} size="sm" /></span>{/if}
                <span class="flex-1">{item.label}</span>
                {#if item.keys}<span class="font-mono text-xs text-gray-500">{item.keys}</span>{/if}
                {#if item.note}<span class="text-[13px] text-gray-500">{item.note}</span>{/if}
            </button>
        {/if}
    {/each}
</div>
