<script lang="ts">
    import { formatDate } from '$lib/dates';
    import { enhance } from "$app/forms";
    import { page } from "$app/state";
    import { Button } from "flowbite-svelte";
    import SettingsCard from "$lib/components/settings/SettingsCard.svelte";

    let { links }: { links: { id: number, creationDate?: Date }[] } = $props();
</script>

<SettingsCard title="Backline">
    <p class="text-sm text-gray-700">
        To link Backline, enter <span class="font-medium">{page.url.origin}</span> in it, under Settings → Brontosound.
    </p>

    {#each links as link (link.id)}
        <form method="POST" action="?/unlinkBackline" class="flex items-center justify-between" use:enhance>
            <input type="hidden" name="id" value={link.id} />
            <span>Linked on {formatDate(link.creationDate)}</span>
            <Button type="submit" color="light" size="xs">Unlink</Button>
        </form>
    {/each}
</SettingsCard>
