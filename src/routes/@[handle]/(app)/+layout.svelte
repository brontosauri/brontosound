<script lang="ts">
    import { faCalendarDays, faGauge, faGears, faHeartPulse, faMusic, faUsers } from '@fortawesome/free-solid-svg-icons';
    import AppShell from '$lib/components/shell/AppShell.svelte';
    import BandSwitcher from '$lib/components/shell/BandSwitcher.svelte';
    import { bandAppUrl } from '$lib/urls';

    let { data, children } = $props();
    let home = $derived(bandAppUrl(data.band.handle));
    let section = (path: string) => bandAppUrl(data.band.handle, path);
    let items = $derived([
        { name: "Dashboard", path: home, icon: faGauge },
        { name: "Songbook", path: section("/songbook"), icon: faMusic },
        { name: "Gigs", path: section("/live"), icon: faCalendarDays },
        { name: "Backline", path: section("/backline"), icon: faHeartPulse, live: data.backlineLive },
        { name: "Members", path: section("/members"), icon: faUsers },
        { name: "Settings", path: section("/settings"), icon: faGears },
    ]);
</script>

<AppShell {items} trail={[{ title: data.band.name, href: home }]}>
    <BandSwitcher slot="sidebarTop" band={data.band} bands={data.bands} />
    {@render children()}
</AppShell>
