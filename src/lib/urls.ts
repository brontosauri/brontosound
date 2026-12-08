import slugify from "slugify";
import type { Gig, Venue } from "./api/live";

export function pathJoin(...pathComponents: string[]){
    const separator = '/';
    const replace = new RegExp(separator+'{1,}', 'g');
    return pathComponents.join(separator).replace(replace, separator);
 }

/** A band's pages: `/@<handle>/<path>`; without a path its Dashboard, as `/@<handle>` is its public profile */
export function bandAppUrl(handle: string, path = ''): string {
    return `/@${handle}${path || '/dashboard'}`;
}

/** Where a band's live session is joined, members and guests alike */
export function bandBacklineUrl(handle: string): string {
    return `/@${handle}/backline/live`;
}

export function buildVenueUrl(handle: string, venue: Pick<Venue, 'id' | 'name'>): string {
    const slug = slugify(venue.name, { lower: true });
    return bandAppUrl(handle, `/live/venues/${venue.id}/${slug}`);
}

/** Under its venue's */
export function buildGigUrl(handle: string, gig: Pick<Gig, 'id' | 'name' | 'venue'>): string {
    const slug = slugify(gig.name, { lower: true });
    return `${buildVenueUrl(handle, gig.venue)}/gig/${gig.id}/${slug}`;
}

const SAFE_PROTOCOLS = ['http:', 'https:', 'mailto:', 'tel:'];

/**
 * `url` if user content may link to it: relative, http(s), mailto or tel. Else undefined, so `javascript:` and `data:`
 * URLs never become links. Parsed as browsers parse it, so variants like ` JaVa\tscript:` are caught too.
 */
export function safeUrl(url: string | null | undefined): string | undefined {
    if (!url) return undefined;
    try {
        return SAFE_PROTOCOLS.includes(new URL(url, 'http://relative.invalid').protocol) ? url : undefined;
    } catch {
        return undefined;
    }
}
