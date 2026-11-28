<script lang="ts">
    import { enhance } from "$app/forms";
    import { invalidate } from "$app/navigation";
    import { page } from "$app/state";
    import { Button, Heading, P, Spinner } from "flowbite-svelte";
    import Fa from "svelte-fa";
    import { faLinkSlash } from "@fortawesome/free-solid-svg-icons";
    import BrontoHeader from "$lib/components/shell/BrontoHeader.svelte";

    let { data } = $props();
    const user = $derived(data.brontoSession?.user);
    const here = $derived(page.url.pathname + page.url.search);

    // Confirmed: Backline fetches its token within seconds. Only then is it linked
    const SLOW_MS = 15_000;
    let slow = $state(false);
    const confirmed = $derived(data.state === 'confirmed'); // a boolean: polling doesn't restart the effect
    $effect(() => {
        if (!confirmed) return;
        const poll = setInterval(() => invalidate('backline:link'), 2000);
        const late = setTimeout(() => slow = true, SLOW_MS);
        return () => { clearInterval(poll); clearTimeout(late); };
    });
</script>

<svelte:head>
    <title>Link Backline</title>
</svelte:head>

<BrontoHeader />

<main class="mx-auto max-w-md space-y-6 p-8 pt-14">
    {#if data.state === 'expired'}
        <div class="flex flex-col items-center gap-6 pt-10 text-center">
            <span class="flex h-12 w-12 items-center justify-center rounded-lg bg-gray-100 text-xl text-gray-500"><Fa icon={faLinkSlash} /></span>
            <Heading tag="h1" class="text-3xl">This linking request has expired</Heading>
            <P>Start again in Backline: Settings → Brontosound.</P>
        </div>
    {:else if data.state === 'linked'}
        <Heading tag="h1" class="text-4xl">Backline is linked</Heading>
        <P>Go back to Backline. You can unlink it from <a href="/me" class="font-medium text-primary-800 hover:underline">your profile</a>.</P>
    {:else if data.state === 'confirmed'}
        <Heading tag="h1" class="text-4xl">Link Backline</Heading>
        <div class="flex items-center gap-3"><Spinner size="5" /><P>Waiting for Backline…</P></div>
        {#if slow}<P class="text-sm text-gray-500">Backline hasn't answered. Check it's still open and shows {data.code}.</P>{/if}
    {:else}
        <Heading tag="h1" class="text-4xl">Link Backline</Heading>
        <div>
            <P>Backline shows this code:</P>
            <P class="mt-2 text-4xl font-bold tracking-widest">{data.code}</P>
        </div>
        {#if user}
            <P class="rounded-lg border border-primary-300 bg-primary-50 p-3 text-sm">Link only if you just opened Backline yourself and it shows this code. Once linked, it can share the Live page with any of your bands, as you.</P>
            <form method="POST" use:enhance>
                <Button type="submit" class="w-full">Link Backline</Button>
            </form>
            <form method="POST" action="/signout" class="text-center text-sm text-gray-500">
                <input type="hidden" name="redirectTo" value={here} />
                {user.handle ? `@${user.handle}` : user.name} ·
                <button type="submit" class="font-medium text-primary-800 hover:underline">Sign out</button>
            </form>
        {:else}
            <Button href="/signin?redirectTo={encodeURIComponent(here)}" class="w-full">Sign in to link</Button>
        {/if}
    {/if}
</main>
