<script lang="ts">
    // The tokens that sign in to the API as you: apps' and your own, revoked here; a new one shown once
    import { enhance } from "$app/forms";
    import { Badge, Button, Checkbox, Input, Label, Table, TableBody, TableBodyCell, TableBodyRow, TableHead, TableHeadCell } from "flowbite-svelte";
    import { API_ROOT } from "$lib/api";
    import { SCOPES } from "$lib/api/scopes";
    import { formatDate } from "$lib/ui/dates";
    import ConfirmBar from "$lib/components/controls/ConfirmBar.svelte";
    import FormStatus from "$lib/components/FormStatus.svelte";
    import ShownOnce from "$lib/components/ShownOnce.svelte";
    import SettingsCard from "$lib/components/settings/SettingsCard.svelte";
    import type { TokenView } from "$lib/server/auth/apiTokens";

    let { tokens, created, error }: {
        tokens: TokenView[],
        created?: string, // the secret of the token just made
        error?: string,
    } = $props();

    let revoking = $state<number | null>(null);
</script>

<SettingsCard title="Apps">
    <p class="text-sm text-gray-700">
        Apps and scripts use your account through the <a href="{API_ROOT}/docs" class="text-primary-800 hover:text-primary-900">API</a>, each with its own token.
    </p>

    {#if tokens.length}
        <Table>
            <TableHead>
                <TableHeadCell>Token</TableHeadCell>
                <TableHeadCell>Scopes</TableHeadCell>
                <TableHeadCell>Last used</TableHeadCell>
                <TableHeadCell class="w-px"><span class="sr-only">Actions</span></TableHeadCell>
            </TableHead>
            <TableBody>
                {#each tokens as token (token.id)}
                    <TableBodyRow>
                        {#if revoking === token.id}
                            <TableBodyCell colspan={4} class="p-2">
                                <ConfirmBar action="?/revokeToken" fields={{ id: token.id }} confirm="Revoke token" onCancel={() => revoking = null}>
                                    Revoke <strong>{token.name}</strong>? What uses it stops working.
                                </ConfirmBar>
                            </TableBodyCell>
                        {:else}
                            <TableBodyCell>
                                {token.name}
                                {#if token.app}<Badge class="ms-2">app</Badge>{/if}
                                <div class="text-sm font-normal text-gray-500">Created {formatDate(token.created)}</div>
                            </TableBodyCell>
                            <TableBodyCell class="whitespace-normal font-mono text-sm font-normal">{token.scopes.join(', ')}</TableBodyCell>
                            <TableBodyCell>{formatDate(token.lastUsed)}</TableBodyCell>
                            <TableBodyCell><Button size="xs" color="red" outline onclick={() => revoking = token.id}>Revoke</Button></TableBodyCell>
                        {/if}
                    </TableBodyRow>
                {/each}
            </TableBody>
        </Table>
    {/if}

    {#if created}
        <ShownOnce value={created}>
            Your token: send it as <code class="font-mono">Authorization: Bearer &lt;token&gt;</code>. It isn't shown again.
        </ShownOnce>
    {/if}

    <form method="POST" action="?/createToken" class="space-y-4" use:enhance>
        <h3 class="font-medium text-gray-900">New token, for a script</h3>
        <Label class="max-w-sm">Name<Input name="name" class="mt-2" placeholder="Setlist exporter" maxlength={100} required /></Label>
        <fieldset class="grid gap-2 sm:grid-cols-2">
            <legend class="mb-2 text-sm font-medium text-gray-900">It may</legend>
            {#each Object.entries(SCOPES) as [scope, description] (scope)}
                <Checkbox name={scope}>{description}</Checkbox>
            {/each}
        </fieldset>
        <div class="flex flex-wrap items-center gap-4">
            <Button type="submit">Create token</Button>
            {#if error}<FormStatus status={{ state: 'failed', message: error }} />{/if}
        </div>
    </form>
</SettingsCard>
