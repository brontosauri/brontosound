<script lang="ts">
    // Buttons that act at once (dismiss, remove, join…), posting `action` with `fields`. A refusal, fail(status, { error }),
    // shows beside them
    import type { Snippet } from 'svelte';
    import type { SubmitFunction } from '@sveltejs/kit';
    import { enhance } from '$app/forms';
    import FormStatus from '../FormStatus.svelte';

    let { action, fields = {}, children }: {
        action: string,
        fields?: Record<string, string | number>,
        children: Snippet,
    } = $props();

    let refusal = $state<string | null>(null);

    const submit: SubmitFunction = () => {
        refusal = null;
        return async ({ result, update }) => {
            await update();
            if (result.type == 'failure') refusal = result.data?.error ?? 'Not done: try again.';
        };
    };
</script>

<form method="POST" {action} class="flex items-center gap-2" use:enhance={submit}>
    {#each Object.entries(fields) as [name, value] (name)}<input type="hidden" {name} {value} />{/each}
    {@render children()}
    {#if refusal}<FormStatus status={{ state: 'failed', message: refusal }} />{/if}
</form>
