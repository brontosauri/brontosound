<script lang="ts">
    import { faCheck } from '@fortawesome/free-solid-svg-icons';
    import Fa from 'svelte-fa';
    import { isChord } from '$lib/chords/chordSymbols';
    import type { ChordEdit } from './chartEditor.svelte';

    /**
     * Writing a chord over a letter: type it or pick one of the song's. Enter or `]` puts it there, Esc leaves it.
     * Under the letter on a computer; on a phone, a bar above the keyboard.
     */
    let { edit, suggestions, sameChords, phone, style = '', onDraft, onToggleAll, onDone, onRemove }: {
        edit: ChordEdit, // changed through `onDraft` and `onToggleAll`
        suggestions: string[],
        sameChords: number, // chords with the name of the one changed, itself included
        phone: boolean,
        style?: string, // where it goes, on a computer
        onDraft: (draft: string) => void,
        onToggleAll: () => void,
        onDone: (save: boolean) => void,
        onRemove: () => void,
    } = $props();

    let bad = $derived(!!edit.draft.trim() && !isChord(edit.draft.trim()) && !edit.draft.trim().startsWith('*'));

    function focus(input: HTMLInputElement) {
        input.focus({ preventScroll: true });
        if (edit.typed) input.setSelectionRange(input.value.length, input.value.length); // typing goes on
        else input.select();
    }

    function onKeydown(event: KeyboardEvent) {
        event.stopPropagation();
        if (event.key == 'Enter' || event.key == ']') {
            event.preventDefault();
            onDone(true);
        } else if (event.key == 'Escape') {
            event.preventDefault();
            onDone(false);
        }
    }

    function pick(name: string) {
        onDraft(name);
        onDone(true);
    }

    const input = 'min-w-0 rounded-lg border bg-gray-50 px-2.5 font-bold text-primary-800 focus:ring-1';
    const chip = 'shrink-0 rounded-lg border border-gray-200 bg-white px-2 font-bold text-primary-800 hover:bg-gray-50';
</script>

{#snippet allToggle(height: string)}
    <button type="button" aria-pressed={edit.all} title="Change every chord like this one" onclick={onToggleAll}
        class="inline-flex shrink-0 items-center gap-1.5 rounded-lg border pl-2 pr-2.5 text-[13px] font-medium {height}
            {edit.all ? 'border-primary-300 bg-primary-100 text-primary-900' : 'border-gray-300 bg-white text-gray-700'}">
        <span class="flex h-3.5 w-3.5 items-center justify-center rounded-sm border-[1.5px] text-white {edit.all ? 'border-primary-700 bg-primary-700' : 'border-gray-400 bg-white'}">
            <Fa icon={faCheck} size="xs" />
        </span>
        All {sameChords}
    </button>
{/snippet}

<div role="dialog" aria-label="Chord" tabindex="-1" onpointerdown={event => event.stopPropagation()}
    class={phone
        ? 'flex shrink-0 flex-col gap-2 border-t border-gray-200 bg-white px-3 py-2.5'
        : 'absolute z-20 flex w-[252px] flex-col gap-2 rounded-lg border border-gray-200 bg-white p-2.5 shadow-lg'}
    {style}>
    {#if phone}
        <div class="flex gap-1.5 overflow-x-auto">
            {#each suggestions as name (name)}<button type="button" class="{chip} h-10 min-w-[48px] text-[15px]" onclick={() => pick(name)}>{name}</button>{/each}
        </div>
    {/if}
    <div class="flex gap-1.5 {phone ? 'gap-2' : ''}">
        <input {@attach focus} value={edit.draft} oninput={event => onDraft(event.currentTarget.value)} onkeydown={onKeydown} aria-label="Chord" placeholder="Chord" autocomplete="off" autocapitalize="characters" spellcheck="false"
            class="{input} {phone ? 'h-11 flex-1 text-base' : 'h-[34px] w-full text-[15px]'} {bad ? 'border-red-700 focus:border-red-700 focus:ring-red-700' : 'border-primary-500 focus:border-primary-500 focus:ring-primary-500'}" />
        {#if sameChords > 1}{@render allToggle(phone ? 'h-11' : 'h-[34px]')}{/if}
        {#if phone}
            {#if edit.id !== null}
                <button type="button" class="h-11 shrink-0 rounded-lg border border-red-300 bg-white px-3 text-[15px] font-medium text-red-700" onclick={onRemove}>Remove</button>
            {/if}
            <button type="button" class="h-11 shrink-0 rounded-lg bg-primary-700 px-4 text-[15px] font-medium text-white hover:bg-primary-800" onclick={() => onDone(true)}>
                {edit.id === null ? 'Add' : 'Change'}
            </button>
        {/if}
    </div>
    {#if !phone && suggestions.length}
        <div class="flex flex-wrap gap-1">
            {#each suggestions as name (name)}<button type="button" class="{chip} h-7 min-w-[34px] text-[13px]" onclick={() => pick(name)}>{name}</button>{/each}
        </div>
    {/if}
    {#if bad}<span class="text-xs text-red-700">Not a chord. Try C, Dm7 or G/B</span>{/if}
</div>
