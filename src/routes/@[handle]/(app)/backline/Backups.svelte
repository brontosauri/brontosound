<script lang="ts">
    import { Table, TableBody, TableBodyCell, TableBodyRow, TableHead, TableHeadCell } from 'flowbite-svelte';
    import type { Backup } from '$lib/api/backline';
    import { formatDateTime } from '$lib/ui/dates';
    import { formatSize } from '$lib/songFiles/songFile';

    /** Members' backups of their Backline projects, in the band's storage */
    let { backups }: { backups: Backup[] } = $props();
</script>

<section aria-labelledby="backups" class="mt-8">
    <h2 id="backups" class="mb-2 text-2xl font-bold text-gray-900">Backups</h2>
    <p class="mb-4 text-sm text-gray-700">Members' Backline projects, in the band's storage under <span class="font-mono">Backline/</span>.</p>
    <div class="overflow-x-auto">
        <Table class="min-w-[32rem]">
            <TableHead>
                <TableHeadCell>Project</TableHeadCell>
                <TableHeadCell>Member</TableHeadCell>
                <TableHeadCell>Size</TableHeadCell>
                <TableHeadCell>Backed up</TableHeadCell>
            </TableHead>
            <TableBody>
                {#each backups as backup (`${backup.owner}/${backup.project}`)}
                    <TableBodyRow>
                        <TableBodyCell>{backup.project}</TableBodyCell>
                        <TableBodyCell class="font-normal text-gray-600">@{backup.owner}</TableBodyCell>
                        <TableBodyCell class="font-normal text-gray-600">{formatSize(backup.bytes)}</TableBodyCell>
                        <TableBodyCell class="font-normal text-gray-600">{backup.at ? formatDateTime(backup.at) : 'Not finished'}</TableBodyCell>
                    </TableBodyRow>
                {/each}
            </TableBody>
        </Table>
    </div>
</section>
