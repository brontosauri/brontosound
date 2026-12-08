<script lang="ts">
    import BrontoHeader from '$lib/components/shell/BrontoHeader.svelte';
    import HerdFooter from '$lib/components/HerdFooter.svelte';
    import { apiUrl } from '$lib/api';
    import FieldsTable from './FieldsTable.svelte';
    import OperationView from './OperationView.svelte';
    import TypeOf from './TypeOf.svelte';

    let { data } = $props();
</script>

<svelte:head><title>{data.pageTitle}</title></svelte:head>

<div class="flex min-h-screen flex-col">
    <BrontoHeader />
    <main class="mx-auto w-full max-w-4xl flex-1 space-y-10 px-6 py-14">
        <div class="space-y-4">
            <h1 class="text-5xl font-bold text-gray-900">{data.pageTitle}</h1>
            <p class="text-sm text-gray-500">
                Version {data.version} · <code class="font-mono">{data.root}</code> ·
                <a href={apiUrl('GET /openapi.json')} class="text-primary-800 hover:text-primary-900">OpenAPI 3.1 spec</a>
            </p>
            <div class="space-y-2 text-gray-700">
                <p>A browser signed in here calls it as that person. Each operation needs a permission, from their herd role or their role in the band.</p>
                <p>Bodies are JSON, files <code class="font-mono text-sm">application/octet-stream</code>. Errors respond <code class="font-mono text-sm">{'{ "message": "…" }'}</code> with their status; a 400 names the field.</p>
            </div>
        </div>

        <nav class="space-y-2" aria-label="Operations">
            <h2 class="text-2xl font-bold text-gray-900">Operations</h2>
            <ul class="columns-1 gap-8 text-sm sm:columns-2">
                {#each data.operations as operation (operation.id)}
                    <li class="break-inside-avoid py-0.5">
                        <a href="#{operation.id}" class="text-primary-800 hover:text-primary-900">
                            <span class="inline-block w-14 font-medium">{operation.method}</span><code class="font-mono">{operation.path}</code>
                        </a>
                    </li>
                {/each}
            </ul>
        </nav>

        <div class="space-y-6">
            {#each data.operations as operation (operation.id)}
                <OperationView {operation} />
            {/each}
        </div>

        <section class="space-y-6">
            <h2 class="text-2xl font-bold text-gray-900">Schemas</h2>
            {#each data.schemas as schema (schema.name)}
                <div id="schema-{schema.name}" class="scroll-mt-6 space-y-2">
                    <h3 class="font-mono text-lg font-medium text-gray-900">{schema.name}</h3>
                    {#if schema.description}<p class="text-gray-700">{schema.description}</p>{/if}
                    {#if schema.fields.length}
                        <FieldsTable fields={schema.fields} />
                    {:else}
                        <p class="text-sm text-gray-700"><TypeOf type={schema.type} /></p>
                    {/if}
                </div>
            {/each}
        </section>
    </main>
    <HerdFooter />
</div>
