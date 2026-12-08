import slugify from "slugify";
import type { Gig, Venue } from "./api/live";

export function arrayEquals<T>(a: Array<T>, b: Array<T>) {
    return Array.isArray(a) &&
        Array.isArray(b) &&
        a.length === b.length &&
        a.every((val, index) => val === b[index]);
}

export function sleep(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

export function pathJoin(...pathComponents: string[]){
    const separator = '/';
    const replace = new RegExp(separator+'{1,}', 'g');
    return pathComponents.join(separator).replace(replace, separator);
 }

/** A band's pages: `/@<handle>/<path>`; without a path its Dashboard, as `/@<handle>` is its public profile */
export function bandAppUrl(handle: string, path = ''): string {
    return `/@${handle}${path || '/dashboard'}`;
}

/** Where a band's live session is joined, members and guests alike: `/@<handle>/backline/live…` */
export function bandBacklineUrl(handle: string, path = ''): string {
    return `/@${handle}/backline/live${path}`;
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
