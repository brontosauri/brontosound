import { error } from '@sveltejs/kit';
import TypeOrm from '$lib/db';
import type { Band } from '$lib/db/entities/band';
import { LiveVenue, LiveVenueLink, LiveVenueLinkSource, type LiveVenueLocation } from '$lib/db/entities/live';
import type { User } from '$lib/db/entities/user';
import type { Location, NewVenue, Place, Venue, VenueChanges } from '$lib/api/live';

// The band's venues: where it plays, or would like to. The API's endpoints and the Gigs pages share these; another
// band's venues don't exist (404)

export async function listVenues(band: Band): Promise<Venue[]> {
    const rows = await (await venues()).find({ where: { band: { id: band.id } }, order: { id: 'ASC' } });
    return rows.map(venueOf);
}

export async function countVenues(band: Band): Promise<number> {
    return (await venues()).countBy({ band: { id: band.id } });
}

export async function findVenue(band: Band, id: number): Promise<Venue> {
    return venueOf(await findRow(band, id));
}

export async function createVenue(band: Band, { name, note }: NewVenue, by: User): Promise<Venue> {
    const author = { id: by.id };
    const { id } = await (await venues()).save({ band: { id: band.id }, name, note, createdBy: author, lastModifiedBy: author });
    return findVenue(band, id);
}

export async function changeVenue(band: Band, id: number, changes: VenueChanges, by: User): Promise<Venue> {
    const row = await findRow(band, id);
    await (await venues()).save({ id: row.id, ...changes, lastModifiedBy: { id: by.id } });
    return findVenue(band, id);
}

/** Set where the venue is: its location, and the links found with it, which replace those its previous place brought */
export async function setPlace(band: Band, id: number, place: Place, by: User): Promise<Venue> {
    const row = await findRow(band, id);
    const kept = (row.links ?? []).filter(link => link.source != LiveVenueLinkSource.MAPS_PROVIDER);
    const author = { id: by.id };
    const found = newLinks(kept, place.links).map(link => ({
        ...link, source: LiveVenueLinkSource.MAPS_PROVIDER, venue: { id: row.id }, createdBy: author, lastModifiedBy: author,
    }));
    await (await TypeOrm.getDb()).transaction(async manager => {
        await manager.delete(LiveVenueLink, { venue: { id: row.id }, source: LiveVenueLinkSource.MAPS_PROVIDER });
        await manager.save(LiveVenueLink, found);
        await manager.save(LiveVenue, { id: row.id, location: { ...place.location, id: row.location?.id }, lastModifiedBy: author });
    });
    return findVenue(band, id);
}

export async function removeLink(band: Band, venueId: number, linkId: number): Promise<void> {
    const venue = await findRow(band, venueId);
    const { affected } = await (await TypeOrm.getRepository(LiveVenueLink)).delete({ id: linkId, venue: { id: venue.id } });
    if (!affected) error(404, 'No such link');
}

/** The links found that the venue lacks: none of the same type or value as one it has, or as another found */
function newLinks(own: Place['links'], found: Place['links']): Place['links'] {
    const links = [...own];
    for (const link of found) {
        const known = links.some(other => other.type == link.type || other.value == link.value);
        if (!known) links.push(link);
    }
    return links.slice(own.length);
}

async function venues() {
    return TypeOrm.getRepository(LiveVenue);
}

async function findRow(band: Band, id: number): Promise<LiveVenue> {
    const row = Number.isInteger(id) ? await (await venues()).findOneBy({ id, band: { id: band.id } }) : null;
    if (!row) error(404, 'No such venue');
    return row;
}

function venueOf(row: LiveVenue): Venue {
    return {
        id: row.id,
        name: row.name,
        note: row.note,
        location: row.location ? locationOf(row.location) : null,
        links: (row.links ?? []).map(({ id, type, value, source }) => ({ id, type, value, source })),
        added: row.creationDate.toISOString(),
    };
}

function locationOf(location: LiveVenueLocation): Location {
    return {
        latitude: Number(location.latitude),
        longitude: Number(location.longitude),
        formattedAddress: location.formattedAddress,
        poiName: location.poiName,
        googlemapsPlaceId: location.googlemapsPlaceId,
        street: location.street,
        streetNumber: location.streetNumber,
        city: location.city,
        postalCode: location.postalCode,
        country: location.country,
    };
}
