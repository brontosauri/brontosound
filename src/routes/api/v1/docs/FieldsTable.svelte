<script lang="ts">
    // An object's fields, or an operation's parameters (`in`: path or query)
    import { Table, TableBody, TableBodyCell, TableBodyRow, TableHead, TableHeadCell } from 'flowbite-svelte';
    import type { Field } from './jsonSchema';
    import TypeOf from './TypeOf.svelte';

    let { fields }: { fields: (Field & { in?: string })[] } = $props();
</script>

<Table>
    <TableHead>
        <TableHeadCell>Field</TableHeadCell>
        <TableHeadCell>Type</TableHeadCell>
        <TableHeadCell>Description</TableHeadCell>
    </TableHead>
    <TableBody>
        {#each fields as field (field.name)}
            <TableBodyRow>
                <TableBodyCell class="align-top">
                    <code class="font-mono text-sm text-gray-900">{field.name}</code>
                    <span class="block text-xs font-normal text-gray-500">{[field.in, field.required ? null : 'optional'].filter(Boolean).join(', ')}</span>
                </TableBodyCell>
                <TableBodyCell class="whitespace-normal align-top"><TypeOf type={field.type} /></TableBodyCell>
                <TableBodyCell class="whitespace-normal align-top font-normal text-gray-700">{field.description ?? ''}</TableBodyCell>
            </TableBodyRow>
        {/each}
    </TableBody>
</Table>
