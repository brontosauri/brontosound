<script lang="ts">
    // The signed-in pages' frame: header, the area's sidebar `items` (none: one centred column), breadcrumb, title, footer.
    // The breadcrumb, when the page has one, is Home, the area's `trail`, then the page's own
    import { Alert, Breadcrumb, BreadcrumbItem } from 'flowbite-svelte'
    import { page } from '$app/stores';
    import ResponsiveSidebar, { type NavItem } from './ResponsiveSidebar.svelte';
    import BrontoHeader from './BrontoHeader.svelte';
    import PageTitle from '$lib/components/PageTitle.svelte';
    import PoweredBy from '$lib/components/PoweredBy.svelte';
    import LegalBanners from './LegalBanners.svelte';
    import versionInfo from '$lib/version.json';

    type Crumb = { title: string, href?: string };

    export let items: NavItem[] = [];
    export let trail: Crumb[] = [];

    let isMobile: boolean;
    let sidebarComponent: ResponsiveSidebar | undefined;
    $: crumbs = $page.data.breadcrumb ? [...trail, ...($page.data.breadcrumb as Crumb[])] : [];
</script>

<div class="flex min-h-dvh flex-col">
<BrontoHeader bind:isMobile bind:sidebarComponent />

<section id="content" class:mx-auto={!items.length} class:max-w-3xl={!items.length}>
    {#if items.length}
        <ResponsiveSidebar {items} bind:isMobile bind:this={sidebarComponent}>
            <slot name="sidebarTop" />
        </ResponsiveSidebar>
    {/if}

    {#if crumbs.length}
        <div id="breadcrumb">
            <Breadcrumb aria-label="Breadcrumb">
                <BreadcrumbItem href="/home" home>Home</BreadcrumbItem>
                {#each crumbs.slice(0, -1) as item, i (i)}
                    <BreadcrumbItem href={item.href}>{item.title}</BreadcrumbItem>
                {/each}
                <BreadcrumbItem>{crumbs[crumbs.length - 1].title}</BreadcrumbItem>
            </Breadcrumb>
        </div>
    {/if}

    <div class="pageContent">
        <LegalBanners />
        {#each $page.data.configWarnings ?? [] as warning, i (i)}
            <Alert color="red" class="mb-4">{warning}</Alert>
        {/each}
        <!-- Pages that need actions next to the title render their own PageTitle and omit `pageTitle` -->
        {#if $page.data.pageTitle}
            <PageTitle title={$page.data.pageTitle} />
        {/if}

        <slot />
    </div>
</section>

<footer class="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 px-6 py-5 text-sm text-gray-500">
    <PoweredBy />
    <div class="flex flex-wrap items-center gap-6">
        <span title="Released on {versionInfo.releaseDate}">v{versionInfo.version}</span>
        <a href="/" class="hover:text-gray-700">{$page.data.herdName}</a>
        <a href="/rules" class="hover:text-gray-700">Herd rules</a>
        <a href="/terms" class="hover:text-gray-700">Terms</a>
        <a href="/privacy" class="hover:text-gray-700">Privacy</a>
        {#if $page.data.herdContact}<a href="mailto:{$page.data.herdContact}" class="hover:text-gray-700">Contact the admin</a>{/if}
    </div>
</footer>
</div>

<style>
    #content {
        display: flow-root; /* contains the floating sidebar */
        width: 100%;
        flex: 1 0 auto;
        padding: 1.5rem 1.5rem 4rem;
    }

    #breadcrumb {
        margin-bottom: 1rem;
        overflow: auto;
    }

    .pageContent {
        display: flow-root;
    }
</style>
