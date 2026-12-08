import { error, json, type RequestHandler } from '@sveltejs/kit';
import type { Band } from '$lib/dbEntities/band';
import { authorize } from '$lib/server/access';
import { quotaFor } from '$lib/server/quotas';
import { clientFor, GUEST_COOKIE, join, liveBackline, toHost } from '$lib/server/backline/liveSession';

// A browser's end of a band's live session (docs/backline.md): its mailbox to and from Backline. Members and live
// guests get in (`backline.join`), while the band's Backline is live

function liveBand(locals: App.Locals): Band {
    const { band } = authorize(locals.access, 'backline.join');
    if (!liveBackline(band.id)) error(404, "The band's Backline isn't live");
    return band;
}

/** The browser's seat in the band's session: 410 when it has none there (any more), so it joins again */
function seatIn(band: Band, id: string) {
    const client = clientFor(id);
    if (client.band !== band.id) error(410, 'Join again');
    return client;
}

// Pull: without `id`, takes a seat in the band's session; with it, waits for Backline's messages after number `after`
export const GET: RequestHandler = async ({ url, locals, cookies }) => {
    const band = liveBand(locals);
    const id = url.searchParams.get('id');
    if (!id) {
        const { user, membership } = locals.access;
        const person = user ? `user:${user.id}` : `guest:${cookies.get(GUEST_COOKIE)}`;
        const seat = join(band.id, person, user?.name ?? 'Guest', !membership, quotaFor('backlineGuests', band));
        if (!seat) {
            error(503, 'The live session is full');
        }
        return json({ id: seat, next: 0, items: [] });
    }
    return json(await seatIn(band, id).inbox.pull(Number(url.searchParams.get('after')) || 0));
};

// Push: messages for Backline
export const POST: RequestHandler = async ({ url, request, locals }) => {
    const band = liveBand(locals);
    const id = url.searchParams.get('id') ?? '';
    seatIn(band, id);
    const { items } = await request.json();
    if (Array.isArray(items)) {
        toHost(id, items.filter(item => typeof item === 'string').slice(0, 64));
    }
    return new Response(null, { status: 204 });
};
