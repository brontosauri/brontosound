import { error } from '@sveltejs/kit';
import type { Band } from '$lib/db/entities/band';
import type { Announcement, LiveSession } from '$lib/api/backline';
import type { GuestAccess, MemberAccess } from '../../http/access';
import { quotaFor } from '../../herd/quotas';
import { admission, announce, clientFor, hostFor, join, liveBackline, toClients, toHost, type HostSignIn } from './liveSession';

// A band's live session in the API (docs/backline.md): the band's Backline hosts it, signed in as a member who may
// (`backline.host`); members and live guests take seats in it (`backline.join`)

const signInOf = ({ user, token }: MemberAccess): HostSignIn => ({ user: user.id, token: token?.id ?? null });

/** Goes live as the band's Backline. The answer names the band, whose handle may have changed */
export function goLive(access: MemberAccess, announcement: Announcement): LiveSession {
    const { band, user } = access;
    const live = announce({ ...announcement, band: band.id, by: user.name, ...signInOf(access) });
    return { ...live, handle: band.handle };
}

/** What the band's browsers did since message `after`; waits until there is something */
export async function hostInbox(access: MemberAccess, instance: string, after: number) {
    return await hostFor(access.band.id, instance, signInOf(access)).inbox.pull(after);
}

export async function messageSeats(access: MemberAccess, instance: string, items: { seat: string, message: string }[]): Promise<void> {
    toClients(hostFor(access.band.id, instance, signInOf(access)), items);
}

/**
 * A seat for the caller: a person has one, across bands. 404 when nothing is live, 403 when Backline doesn't let them in
 * (members, while it lets in only who has the PIN), 503 when the guest seats are taken
 */
export async function takeSeat({ band, user, membership, guestToken }: GuestAccess): Promise<{ id: string }> {
    if (!liveBackline(band.id)) error(404, "The band's Backline isn't live");
    const entry = admission(band.id, !!membership, guestToken);
    if (!entry) error(403, "The band's Backline lets in only who has its PIN");
    const member = entry == 'member' ? user?.id : undefined;
    const person = member !== undefined ? `user:${member}` : `guest:${guestToken}`;
    const id = join(band.id, person, user?.name ?? 'Guest', member, quotaFor('backlineGuests', band));
    if (!id) error(503, 'The live session is full');
    return { id };
}

/** Backline's messages to the seat after number `after`; waits until there is something */
export async function seatInbox({ band }: GuestAccess, seat: string, after: number) {
    return await seatIn(band, seat).inbox.pull(after);
}

export async function messageHost({ band }: GuestAccess, seat: string, messages: string[]): Promise<void> {
    seatIn(band, seat);
    toHost(seat, messages);
}

/** A seat in the band's session: 409 when its person took one elsewhere, 410 when it is gone, so the browser takes another */
function seatIn(band: Band, seat: string) {
    const client = clientFor(seat);
    if (client.band !== band.id) error(410, 'Join again');
    return client;
}
