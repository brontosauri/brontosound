<script lang="ts">
    import type { Component } from 'svelte';
    import { Badge } from 'flowbite-svelte';
    import { EnvelopeOutline, GlobeOutline, LinkOutline, MapPinOutline, PhoneOutline, ProfileCardOutline } from 'flowbite-svelte-icons';
    import type { VenueLink } from '$lib/api/live';
    import { LocationLinkType } from '$lib/dbEntities/location';
    import { PLACE_PAGE_LABELS } from '$lib/maps/place';
    import { safeUrl } from '$lib/safeUrl';

    /** A venue's links, as badges; with `onRemove`, each can be dismissed */
    let { links, onRemove }: {
        links: VenueLink[],
        onRemove?: (link: VenueLink) => void,
    } = $props();

    type Shown = { icon: Component, text: string, href?: string };

    function shown(link: VenueLink): Shown {
        switch (link.type) {
            case LocationLinkType.WEBSITE:
                return { icon: GlobeOutline, text: link.value, href: safeUrl(link.value) };
            case LocationLinkType.PHONE_NUMBER:
                return { icon: PhoneOutline, text: link.value, href: `tel:${link.value}` };
            case LocationLinkType.EMAIL:
                return { icon: EnvelopeOutline, text: link.value, href: `mailto:${link.value}` };
            case LocationLinkType.INSTAGRAM:
                return { icon: ProfileCardOutline, text: `@${link.value}`, href: `https://instagram.com/${link.value}` };
            case LocationLinkType.FACEBOOK:
                return { icon: ProfileCardOutline, text: `@${link.value}`, href: `https://facebook.com/${link.value}` };
        }
        const placePage = PLACE_PAGE_LABELS[link.type];
        if (placePage) return { icon: MapPinOutline, text: placePage, href: safeUrl(link.value) };
        return { icon: LinkOutline, text: link.value };
    }
</script>

<div class="mb-5">
    {#each links as link (link.id)}
        {@const { icon: Icon, text, href } = shown(link)}
        <Badge dismissable={!!onRemove} on:close={() => onRemove?.(link)} {href} class="mb-2 mr-2 h-8" border>
            <Icon style="display:inline" />
            {text}
        </Badge>
    {/each}
</div>
