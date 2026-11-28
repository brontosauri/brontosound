<script lang="ts">
    import { faCalendarDays, faGauge, faGears, faHeartPulse, faMusic, faUsers } from '@fortawesome/free-solid-svg-icons';
    import AppShell from '$lib/components/shell/AppShell.svelte';
    import BandSwitcher from '$lib/components/shell/BandSwitcher.svelte';
    import { bandAppUrl } from '$lib/misc';

    let { data, children } = $props();
    let home = $derived(bandAppUrl(data.band.handle));
    let items = $derived([
        { name: "Dashboard", path: home, icon: faGauge },
        { name: "Songbook", path: `${home}/songbook`, icon: faMusic },
        { name: "Gigs", path: `${home}/live`, icon: faCalendarDays },
        { name: "Backline", path: `${home}/backline`, icon: faHeartPulse, live: data.backlineLive },
        { name: "Members", path: `${home}/members`, icon: faUsers },
        { name: "Settings", path: `${home}/settings`, icon: faGears },
    ]);
</script>

<AppShell {items} trail={[{ title: data.band.name, href: home }]}>
    <BandSwitcher slot="sidebarTop" band={data.band} bands={data.bands} />
    {@render children()}
</AppShell>
