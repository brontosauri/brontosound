<script lang="ts">
    // Home's list of your bands, with the invites waiting for you on top
    import { Badge, Button } from "flowbite-svelte";
    import Fa from "svelte-fa";
    import { faChevronRight, faPlus } from "@fortawesome/free-solid-svg-icons";
    import { bandAppUrl } from "$lib/misc";
    import type { BandSummary } from "$lib/dbEntities/band";
    import BandLogo from "$lib/components/BandLogo.svelte";
    import YourInvites, { type PendingInvite } from "./YourInvites.svelte";

    let { bands, invites }: { bands: BandSummary[], invites: PendingInvite[] } = $props();
</script>

<section class="flex flex-col gap-4">
    <div class="flex items-center justify-between gap-4">
        <h2 class="text-2xl font-bold text-gray-900">Your bands</h2>
        <Button href="/me/new-band" color="light" size="sm"><Fa icon={faPlus} size="sm" class="me-2" />Create a band</Button>
    </div>

    <YourInvites {invites} />

    {#if bands.length}
        <nav aria-label="Your bands" class="flex flex-col divide-y divide-gray-200 overflow-hidden rounded-lg border border-gray-200">
            {#each bands as band (band.id)}
                <a href={bandAppUrl(band.handle)} class="flex items-center gap-4 px-5 py-4 text-gray-900 hover:bg-gray-50">
                    <BandLogo src={band.logo} />
                    <span class="flex min-w-0 flex-1 flex-col">
                        <span class="truncate font-medium">{band.name}</span>
                        <span class="text-[13px] text-gray-500">@{band.handle}</span>
                    </span>
                    <Badge>{band.role}</Badge>
                    <Fa icon={faChevronRight} size="sm" class="text-gray-400" />
                </a>
            {/each}
        </nav>
    {:else if !invites.length}
        <p class="text-sm text-gray-700">You're in no band yet: create one, or open the invite link a band sent you.</p>
    {/if}
</section>
