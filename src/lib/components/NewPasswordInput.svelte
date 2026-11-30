<script lang="ts">
    // A new password's field: on blur, warns if the password appears in data breaches (when the herd checks them)
    import PasswordInput from "./PasswordInput.svelte";
    import { MIN_PASSWORD_LENGTH } from "$lib/passwordPolicy";

    let { name }: { name: string } = $props();
    let warning = $state<string | null>(null);

    async function check(event: FocusEvent) {
        const password = (event.currentTarget as HTMLInputElement).value;
        if (password.length < MIN_PASSWORD_LENGTH) return warning = null;
        const response = await fetch('/api/password-check', { method: 'POST', body: JSON.stringify({ password }) }).catch(() => null);
        warning = response?.ok ? (await response.json()).warning : null;
    }
</script>

<PasswordInput {name} class="mt-2" minlength={MIN_PASSWORD_LENGTH} autocomplete="new-password" required onblur={check} />
{#if warning}<p role="alert" class="mt-1 text-[13px] font-normal text-red-700">{warning}</p>{/if}
