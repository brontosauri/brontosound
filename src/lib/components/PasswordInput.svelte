<script lang="ts">
    // A password field with a button that shows or hides what's typed
    import { Input } from "flowbite-svelte";
    import Fa from "svelte-fa";
    import { faEye, faEyeSlash } from "@fortawesome/free-regular-svg-icons";

    let { class: className = '', ...rest }: { class?: string, [attribute: string]: unknown } = $props();
    let shown = $state(false);
</script>

<div class="relative {className}">
    <Input {...rest} type={shown ? 'text' : 'password'} class="pe-10" />
    <button type="button" class="absolute inset-y-0 end-0 flex items-center px-3 text-gray-500 hover:text-gray-900"
        aria-label={shown ? 'Hide password' : 'Show password'} aria-pressed={shown} onclick={() => shown = !shown}>
        <Fa icon={shown ? faEyeSlash : faEye} />
    </button>
</div>
