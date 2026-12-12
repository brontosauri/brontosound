<script lang="ts">
    // The link to the project's source code (AGPL §13)
    import { GithubSolid } from 'flowbite-svelte-icons';
    import { PROJECT_URL } from '$lib/project';
</script>

<a href={PROJECT_URL} class="hover:text-gray-700" title="Source code" aria-label="Source code">
    <GithubSolid class="h-5 w-5" />
</a>
