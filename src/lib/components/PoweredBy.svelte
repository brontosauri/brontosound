<script lang="ts">
    // A credit to the project
    import { PROJECT_URL } from '$lib/project';
    import versionInfo from '$lib/version.json';
</script>

<span class="inline-flex items-center gap-2">
    <img src="/bronto.png" class="h-5 w-5 opacity-60" alt="" />
    <span>Powered by <a href={PROJECT_URL} class="font-medium text-gray-700 hover:text-primary-900">Brontosound</a>
        <span title="Released on {versionInfo.releaseDate}">v{versionInfo.version}</span></span>
</span>
