<script lang="ts" module>
    export type PendingInvite = { id: number, role: string, expiresDate: Date, bandName: string, bandLogo: string | null, by: string | null };
</script>

<script lang="ts">
    import { formatDate } from '$lib/ui/dates';
    import { enhance } from "$app/forms";
    import { Button } from "flowbite-svelte";
    import BandLogo from "$lib/components/BandLogo.svelte";

    let { invites }: { invites: PendingInvite[] } = $props();
</script>

{#each invites as invite (invite.id)}
    <div class="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-primary-300 bg-primary-50 px-5 py-4">
        <div class="flex min-w-0 items-center gap-4">
            <BandLogo src={invite.bandLogo} />
            <div>
                <p class="text-gray-900"><strong class="font-medium">{invite.bandName}</strong> invites you as {invite.role}</p>
                <p class="text-[13px] text-gray-500">{invite.by ? `From ${invite.by} · ` : ''}expires on {formatDate(invite.expiresDate)}</p>
            </div>
        </div>
        <div class="flex gap-2">
            <form method="POST" action="?/declineInvite" use:enhance>
                <input type="hidden" name="invite" value={invite.id} />
                <Button type="submit" size="sm" color="light">Decline</Button>
            </form>
            <form method="POST" action="?/acceptInvite" use:enhance>
                <input type="hidden" name="invite" value={invite.id} />
                <Button type="submit" size="sm">Join {invite.bandName}</Button>
            </form>
        </div>
    </div>
{/each}
