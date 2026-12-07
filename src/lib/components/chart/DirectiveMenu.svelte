<script lang="ts" module>
    import type { Directive } from './chartEditor.svelte';

    export const DIRECTIVES: { directive: Directive, label: string }[] = [
        { directive: 'section', label: 'Section' },
        { directive: 'comment', label: 'Comment' },
    ];
</script>

<script lang="ts">
    /** What `@` on a blank line can make it, under the caret: ↑ ↓ and Enter pick, as a click does */
    let { active, style, onPick }: {
        active: number, // the option Enter picks
        style: string, // where it goes
        onPick: (directive: Directive) => void,
    } = $props();
</script>

<div role="listbox" aria-label="Make this line" tabindex="-1" onpointerdown={event => event.stopPropagation()}
    class="absolute z-20 flex w-44 flex-col rounded-lg border border-gray-200 bg-white p-1 shadow-lg" {style}>
    {#each DIRECTIVES as { directive, label }, i (directive)}
        <button type="button" role="option" aria-selected={i == active} onclick={() => onPick(directive)}
            class="flex min-h-[36px] items-center rounded-md px-2.5 text-left text-sm text-gray-900 {i == active ? 'bg-primary-100' : 'hover:bg-gray-100'}">{label}</button>
    {/each}
</div>
