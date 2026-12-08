import { error } from '@sveltejs/kit';
import { In, type DeepPartial, type FindOptionsWhere } from 'typeorm';
import TypeOrm from '$lib/db';
import type { Band } from '$lib/db/entities/band';
import { LiveGig, LiveGigInteraction, LiveVenue, type LiveGigStatus } from '$lib/db/entities/live';
import type { User } from '$lib/db/entities/user';
import type { Gig, GigChanges, Interaction, NewGig, NewInteraction } from '$lib/api/live';

// The band's gigs, each at one of its venues, with the interactions that won it. The API's endpoints and the Gigs
// pages share these; another band's gigs don't exist (404)

type GigFilter = { venue?: number, status?: LiveGigStatus[] };

/** The band's gigs, by date: all, or those at a venue, or in a status */
export async function listGigs(band: Band, { venue, status }: GigFilter = {}): Promise<Gig[]> {
    const where: FindOptionsWhere<LiveGig> = { band: { id: band.id } };
    if (venue !== undefined) where.venue = { id: venue };
    if (status !== undefined) where.status = In(status);
    const rows = await (await gigs()).find({
        where,
        relations: RELATIONS,
        order: { date: 'ASC', interactions: { date: 'ASC' } },
    });
    return rows.map(gigOf);
}

export async function countGigs(band: Band, status: LiveGigStatus[]): Promise<number> {
    return (await gigs()).countBy({ band: { id: band.id }, status: In(status) });
}

export async function findGig(band: Band, id: number): Promise<Gig> {
    return gigOf(await findRow(band, id));
}

export async function createGig(band: Band, gig: NewGig, by: User): Promise<Gig> {
    const author = { id: by.id };
    const columns = await columnsOf(band, gig);
    const { id } = await (await gigs()).save({ ...columns, band: { id: band.id }, createdBy: author, lastModifiedBy: author });
    return findGig(band, id);
}

export async function changeGig(band: Band, id: number, changes: GigChanges, by: User): Promise<Gig> {
    const row = await findRow(band, id);
    const columns = await columnsOf(band, changes);
    await (await gigs()).save({ ...columns, id: row.id, lastModifiedBy: { id: by.id } });
    return findGig(band, id);
}

export async function addInteraction(band: Band, gigId: number, { date, from, note }: NewInteraction, by: User): Promise<Interaction> {
    const gig = await findRow(band, gigId);
    const author = { id: by.id };
    const interactions = await TypeOrm.getRepository(LiveGigInteraction);
    const { id } = await interactions.save({ gig: { id: gig.id }, date: new Date(date), from, note, createdBy: author, lastModifiedBy: author });
    return interactionOf(await interactions.findOneOrFail({ where: { id }, relations: { createdBy: true } }));
}

const RELATIONS = { venue: true, interactions: { createdBy: true } };

async function gigs() {
    return TypeOrm.getRepository(LiveGig);
}

async function findRow(band: Band, id: number): Promise<LiveGig> {
    const row = Number.isInteger(id) && await (await gigs()).findOne({
        where: { id, band: { id: band.id } },
        relations: RELATIONS,
        order: { interactions: { date: 'ASC' } },
    });
    if (!row) error(404, 'No such gig');
    return row;
}

/** The columns of the fields sent */
async function columnsOf(band: Band, { venue, date, ...fields }: GigChanges): Promise<DeepPartial<LiveGig>> {
    const columns: DeepPartial<LiveGig> = fields;
    if (venue !== undefined) columns.venue = await bandVenue(band, venue);
    if (date !== undefined) columns.date = new Date(date);
    return columns;
}

/** A gig is at one of its band's venues */
async function bandVenue(band: Band, id: number): Promise<{ id: number }> {
    const exists = await (await TypeOrm.getRepository(LiveVenue)).existsBy({ id, band: { id: band.id } });
    if (!exists) error(400, 'venue: No such venue');
    return { id };
}

function gigOf(row: LiveGig): Gig {
    return {
        id: row.id,
        venue: { id: row.venue.id, name: row.venue.name },
        name: row.name,
        status: row.status,
        date: row.date.toISOString(),
        note: row.note ?? '',
        proposedFee: row.proposedFee,
        agreedFee: row.agreedFee,
        receivedFee: row.receivedFee,
        interactions: row.interactions.map(interactionOf),
        added: row.creationDate.toISOString(),
    };
}

function interactionOf(row: LiveGigInteraction): Interaction {
    const author = row.createdBy ? { id: row.createdBy.id, name: row.createdBy.name } : null;
    return {
        id: row.id,
        date: row.date.toISOString(),
        from: row.from,
        note: row.note ?? '',
        author,
        added: row.creationDate.toISOString(),
    };
}
