<script lang="ts">
    // An app asks for a token: what it may do as you, and who vouches for its name
    import { Alert, Button, Heading } from "flowbite-svelte";
    import BrontoHeader from "$lib/components/shell/BrontoHeader.svelte";

    let { data, form } = $props();
</script>

<BrontoHeader />

<main class="mx-auto max-w-md space-y-6 p-8 pt-12">
    <div class="space-y-2">
        <Heading tag="h1" class="text-4xl">{data.pageTitle}</Heading>
        <p class="text-sm text-gray-500">
            {#if data.client.site}From {data.client.site}{:else}An app on this device{/if}
        </p>
    </div>
    {#if form?.error}
        <Alert color="red">{form.error}</Alert>
    {/if}
    <div class="space-y-2">
        <p class="text-gray-900">As {data.user?.name}, it may:</p>
        <ul class="list-disc space-y-1 ps-5 text-gray-700">
            {#each data.scopes as scope (scope)}
                <li>{scope}</li>
            {/each}
        </ul>
    </div>
    <p class="text-sm text-gray-500">Revoke it any time in <a href="/me" class="text-primary-800 hover:text-primary-900">Your profile</a> → Apps.</p>
    <form method="POST" class="flex gap-3">
        <Button type="submit" name="decision" value="allow" class="flex-1">Allow</Button>
        <Button type="submit" name="decision" value="deny" color="light" class="flex-1">Deny</Button>
    </form>
</main>
