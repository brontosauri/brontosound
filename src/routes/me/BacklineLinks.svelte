<script lang="ts">
    import { formatDate } from '$lib/dates';
    import { enhance } from "$app/forms";
    import { Button } from "flowbite-svelte";
    import SettingsCard from "$lib/components/settings/SettingsCard.svelte";
    import { bandAppUrl } from "$lib/misc";

    let { links }: { links: { id: number, creationDate?: Date, bandName: string, bandHandle: string }[] } = $props();
</script>

<SettingsCard title="Backline">
    <p class="text-sm text-gray-700">
        To link a Backline, enter this site's address in it, under Settings → Sharing.
    </p>

    {#each links as link}
        <form method="POST" action="?/unlinkBackline" class="flex items-center justify-between" use:enhance>
            <input type="hidden" name="id" value={link.id} />
            <span>Plays for <a href={bandAppUrl(link.bandHandle, '/backline')} class="underline">{link.bandName}</a>, linked on {formatDate(link.creationDate)}</span>
            <Button type="submit" color="light" size="xs">Unlink</Button>
        </form>
    {/each}
</SettingsCard>
