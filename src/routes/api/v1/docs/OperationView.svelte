<script lang="ts">
    // One operation: what it needs, what it takes, what it returns
    import type { Content, Operation } from './spec';
    import FieldsTable from './FieldsTable.svelte';
    import TypeOf from './TypeOf.svelte';

    let { operation }: { operation: Operation } = $props();
</script>

{#snippet content(title: string, content: Content)}
    <div class="space-y-2">
        <h4 class="text-sm font-medium text-gray-900">{title}</h4>
        {#if content.file}
            <p class="text-sm text-gray-700">A file</p>
        {:else if content.fields.length}
            <FieldsTable fields={content.fields} />
        {:else}
            <p class="text-sm text-gray-700">JSON: <TypeOf type={content.type} /></p>
        {/if}
    </div>
{/snippet}

<section id={operation.id} class="scroll-mt-6 space-y-4 rounded-lg border border-gray-200 p-4 sm:p-6">
    <div class="space-y-1">
        <h3 class="flex flex-wrap items-center gap-2">
            <span class="rounded-sm bg-primary-100 px-2 py-0.5 text-xs font-medium text-primary-900">{operation.method}</span>
            <code class="break-all font-mono text-gray-900">{operation.path}</code>
        </h3>
        <p class="text-gray-700">{operation.summary}</p>
        <p class="text-sm text-gray-500">
            {#if operation.permission == 'public'}No sign-in{:else}Needs <code class="font-mono">{operation.permission}</code>{/if}
        </p>
    </div>
    {#if operation.parameters.length}
        <div class="space-y-2">
            <h4 class="text-sm font-medium text-gray-900">Parameters</h4>
            <FieldsTable fields={operation.parameters} />
        </div>
    {/if}
    {#if operation.body}{@render content('Body', operation.body)}{/if}
    {#if operation.response}
        {@render content('Response', operation.response)}
    {:else}
        <p class="text-sm text-gray-700">Responds 204, with no body.</p>
    {/if}
</section>
