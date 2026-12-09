// The bands' live sessions: for each band, the one Backline app that announced its Live page, and the browsers
// watching it on /@<handle>/backline/live. Kept in memory; the API reaches them through live.ts. This server only
// decides who gets in and passes messages along: it never reads them, and the page the browsers show is the one Backline sent (see docs/backline.md).

import { error } from '@sveltejs/kit';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { Mailbox } from './mailbox';
import { herdSettings } from '../../herd/herdSettings';

const GONE_MS = 45_000; // without a pull for this long, Backline or a browser is gone
const REPLACED_MS = 12 * 60 * 60_000; // how long a seat taken over by its person's other window stays told so

/** What Backline receives: a browser took a seat (`joined`, their name; `member`, their id if a member), left it, or sent a message */
type HostItem = { seat: string, joined?: string, member?: number, left?: true, message?: string };

/** Who hosts: a person, and the API token their Backline signed in with (null: a session) */
export interface HostSignIn {
    user: number;
    token: number | null;
}

interface Host extends HostSignIn {
    band: number;      // the id of the band it plays for
    instance: string;  // names one run of the Backline app
    by: string;        // the name of who hosts
    since: Date;       // when it went live
    members: boolean;  // band members get in, signed in as usual
    public: boolean;   // anyone with the PIN gets in
    pin: string;
    page: string;      // the HTML of its remote
    inbox: Mailbox<HostItem>;
    guests: Set<string>; // tokens of visitors who gave the PIN: they hold these, never the PIN
}

interface Client {
    band: number;
    person: string; // `user:<id>` or `guest:<token>`: one seat each, across bands
    name: string;
    member?: number; // the member's id, when let in as one; else a guest, let in by PIN and counted against the guest seats
    inbox: Mailbox<string>;
}

const hosts = new Map<number, Host>(); // by band id
const clients = new Map<string, Client>();
const replaced = new Map<string, number>(); // seats whose person took another one, and when

/** Ends a band's live session: its Backline and its browsers */
function end(host: Host): void {
    host.inbox.release();
    hosts.delete(host.band);
    clients.forEach((client, id) => {
        if (client.band === host.band) {
            client.inbox.release();
            clients.delete(id);
        }
    });
}

/** A browser leaves, and Backline is told */
function leave(id: string, client: Client): void {
    clients.delete(id);
    client.inbox.release();
    hosts.get(client.band)?.inbox.push({ seat: id, left: true });
}

// Forgets whoever stopped pulling
function sweep(): void {
    const now = Date.now();
    hosts.forEach(host => now - host.inbox.lastPull > GONE_MS && end(host));
    clients.forEach((client, id) => now - client.inbox.lastPull > GONE_MS && leave(id, client));
    replaced.forEach((at, id) => now - at > REPLACED_MS && replaced.delete(id));
}

// ---- Backline's side ----

export interface Announcement extends HostSignIn {
    band: number;
    instance: string;
    by: string;
    members: boolean;
    public: boolean;
    pin: string;
    page: string;
}

/** Makes a Backline its band's live one. Another Backline that was live for the band is kicked out, and so are its browsers */
export function announce(a: Announcement): { next: number, ice: string[] } {
    sweep();
    let host = hosts.get(a.band);
    if (host?.instance !== a.instance) {
        if (host) end(host);
        host = { ...a, since: new Date(), inbox: new Mailbox(), guests: new Set() };
        hosts.set(a.band, host);
    } else {
        if (a.pin !== host.pin) {
            host.guests.clear(); // a new PIN lets in only who knows it
        }
        Object.assign(host, a);
        seatOnlyWhoGetsIn(host);
    }
    return { next: host.inbox.next, ice: herdSettings().backlineStunServers };
}

/**
 * The band's live Backline, if it is the one asking: 404 when none is live, 409 when another one took over, 403 when
 * it announced with another sign-in
 */
export function hostFor(band: number, instance: string, { user, token }: HostSignIn): Host {
    sweep();
    const host = hosts.get(band);
    if (!host) {
        error(404, 'Not announced');
    }
    if (host.instance !== instance) {
        error(409, 'Another Backline took over');
    }
    if (host.user !== user || host.token !== token) {
        error(403, 'Announced with another sign-in');
    }
    return host;
}

/** Seats end of those Backline no longer lets in: members' when it stops letting members in, guests' when it stops sharing publicly */
function seatOnlyWhoGetsIn(host: Host): void {
    clients.forEach((client, id) => {
        const allowed = client.member === undefined ? host.public : host.members;
        if (client.band === host.band && !allowed) leave(id, client);
    });
}

/** Messages from Backline to its band's browsers */
export function toClients(host: Host, items: { seat: string, message: string }[]): void {
    for (const { seat, message } of items) {
        const client = clients.get(seat);
        if (client?.band === host.band) {
            client.inbox.push(message);
        }
    }
}

/** The band was suspended or deleted: its live session ends */
export function endBandSession(band: number): void {
    const host = hosts.get(band);
    if (host) end(host);
}

/** An API token was revoked: the Backline that announced with it goes offline */
export function dropHost(token: number): void {
    hosts.forEach(host => host.token === token && end(host));
}

/** Who hosts the band's live Backline left the band: it goes offline */
export function dropHostOf(band: number, user: number): void {
    const host = hosts.get(band);
    if (host?.user === user) end(host);
}

// ---- The browsers' side ----

export interface LiveBackline {
    by: string;
    since: Date;
    members: boolean;
    public: boolean;
    joined: number; // browsers seated
    page: string;
}

/** The band's live session, or null when its Backline isn't live */
export function liveBackline(band: number): LiveBackline | null {
    sweep();
    const host = hosts.get(band);
    if (!host) {
        return null;
    }
    const joined = [...clients.values()].filter(client => client.band === band).length;
    return { by: host.by, since: host.since, members: host.members, public: host.public, joined, page: host.page };
}

/**
 * The cookie holding a visitor's guest token, until Backline changes the PIN. Site-wide, as the live page and the API's
 * seats both read it; the token lets into its band's session only
 */
export const GUEST_COOKIE = 'backlineGuest';

/** Whether the guest token lets its visitor into the band's live session: while its Backline shares publicly */
export function isLiveGuest(band: number, guestToken: string): boolean {
    const host = hosts.get(band);
    return !!host?.public && host.guests.has(guestToken);
}

/** A guest token for the band's public session, if `pin` is its PIN; else null */
export function admitGuest(band: number, pin: string): string | null {
    const host = hosts.get(band);
    if (!host?.public || !isPin(pin, host.pin)) {
        return null;
    }
    const token = randomBytes(24).toString('base64url');
    host.guests.add(token);
    return token;
}

function isPin(pin: string, expectedPin: string): boolean {
    const [given, expected] = [Buffer.from(pin), Buffer.from(expectedPin)];
    return expected.length > 0 && given.length === expected.length && timingSafeEqual(given, expected);
}

/** How someone gets into the band's live session: as a member, while Backline lets members in; as a guest, with a live guest token */
export function admission(band: number, member: boolean, guestToken: string | null): 'member' | 'guest' | null {
    const host = hosts.get(band);
    if (host?.members && member) return 'member';
    if (guestToken !== null && isLiveGuest(band, guestToken)) return 'guest';
    return null;
}

/**
 * Seats a browser and tells Backline, with `member`, their id when they get in as a member. Returns its id, or null
 * when all `guestSeats` are taken (null: no limit); members don't count. A person has one seat, across bands: the one
 * they had is taken from its window
 */
export function join(band: number, person: string, name: string, member: number | undefined, guestSeats: number | null): string | null {
    sweep();
    clients.forEach((client, id) => {
        if (client.person === person) {
            leave(id, client);
            replaced.set(id, Date.now());
        }
    });
    const guests = [...clients.values()].filter(client => client.band === band && client.member === undefined).length;
    if (member === undefined && guestSeats !== null && guests >= guestSeats) {
        return null;
    }
    const id = randomBytes(8).toString('hex');
    clients.set(id, { band, person, name, member, inbox: new Mailbox() });
    hosts.get(band)?.inbox.push({ seat: id, joined: name, member });
    return id;
}

/**
 * A browser's mailbox: 409 when its person took a seat in another window, so it stops; 410 when it is not seated
 * (any more), so it joins again
 */
export function clientFor(id: string): Client {
    sweep();
    if (replaced.has(id)) {
        error(409, 'Open in another window');
    }
    const client = clients.get(id);
    if (!client) {
        error(410, 'Join again');
    }
    return client;
}

/** Messages from a browser to its band's Backline */
export function toHost(id: string, messages: string[]): void {
    const host = hosts.get(clientFor(id).band);
    for (const message of messages) {
        host?.inbox.push({ seat: id, message });
    }
}
