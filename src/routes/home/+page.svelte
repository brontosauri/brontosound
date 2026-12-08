<script lang="ts">
    // Your Home, where signing in lands: who you are, then your invites and bands
    import { onMount } from "svelte";
    import { replaceState } from "$app/navigation";
    import { page } from "$app/state";
    import { Button } from "flowbite-svelte";
    import AppShell from "$lib/components/shell/AppShell.svelte";
    import UserAvatar from "$lib/components/UserAvatar.svelte";
    import { HerdRole } from "$lib/db/entities/user";
    import SignOut from "../signin/SignOut.svelte";
    import YourBands from "./YourBands.svelte";

    let { data } = $props();
    let user = $derived(page.data.user!);
    const methods: Record<string, string> = { credentials: 'password', google: 'Google' };
    let method = $derived(methods[data.signedInWith ?? '']);
    let signedInAs = $derived([user.handle && `@${user.handle}`, method && `signed in with ${method}`].filter(Boolean).join(' · '));

    // Just joined with an invite link (/join/<token>): said once, then the address forgets it
    // svelte-ignore state_referenced_locally
    const joined = data.bands.find(band => band.handle === page.url.searchParams.get('joined'));
    onMount(() => { if (joined) replaceState(page.url.pathname, {}); });
</script>

<svelte:head><title>{page.data.herdName}</title></svelte:head>

<AppShell>
    <div class="flex flex-col gap-14 pt-10">
        <section class="flex flex-wrap items-center gap-x-6 gap-y-5">
            <UserAvatar size="lg" />
            <div class="flex min-w-0 flex-[1_1_220px] flex-col gap-0.5">
                <h1 class="break-words text-5xl font-bold tracking-tight text-gray-900">Hi, {user.name}</h1>
                {#if signedInAs}<p class="text-sm text-gray-500">{signedInAs}</p>{/if}
            </div>
            <div class="flex flex-wrap gap-2">
                <Button href="/me" color="light">Edit profile</Button>
                <!-- by role: a herd admin who still needs two-step verification learns it there -->
                {#if user.herdRole === HerdRole.ADMIN}<Button href="/admin" color="light">Herd admin</Button>{/if}
                <SignOut options={{ redirectTo: '/' }}><span slot="submitButton">Sign out</span></SignOut>
            </div>
        </section>

        {#if joined}
            <p class="flex items-start gap-3 rounded-lg border border-primary-300 bg-primary-50 px-4 py-3 text-sm text-gray-900">
                <span class="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary-700"></span><span>You joined <strong>{joined.name}</strong>.</span>
            </p>
        {/if}

        <YourBands bands={data.bands} invites={data.invites} />
    </div>
</AppShell>
