<script lang="ts">
    import { Button } from 'flowbite-svelte';
    import Fa from 'svelte-fa';
    import { faPlay } from '@fortawesome/free-solid-svg-icons';
    import { formatTime } from '$lib/ui/dates';

    /** The band's live session, and the way in: a tab of its own, as the session fills the window */
    let { live, href }: { live: { by: string, since: Date, members: boolean, public: boolean, joined: number }, href: string } = $props();
    const who = $derived(entryOf(live));

    function entryOf({ members, public: withPin }: { members: boolean, public: boolean }): string {
        if (members && withPin) return 'Band members and anyone with the PIN';
        if (members) return 'Band members';
        if (withPin) return 'Anyone with the PIN';
        return 'Nobody through Brontosound';
    }
</script>

<section aria-label="Live session" class="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 rounded-lg border border-primary-300 bg-primary-50 p-6">
    <div class="flex min-w-0 flex-col gap-2">
        <span class="flex items-center gap-2 text-sm font-medium text-primary-900">
            <span aria-hidden="true" class="h-2.5 w-2.5 rounded-full bg-primary-700 ring-4 ring-primary-300"></span>
            Live now
        </span>
        <span class="text-[22px] font-bold leading-tight text-gray-900">{live.by}'s Backline</span>
        <span class="text-sm text-gray-600">
            {live.joined} joined · {who} · Since {formatTime(live.since)}
        </span>
    </div>
    <Button {href} target="_blank" rel="noopener" class="gap-2 max-sm:w-full"><Fa icon={faPlay} size="sm" />Join</Button>
</section>
