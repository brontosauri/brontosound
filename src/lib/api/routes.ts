import { z } from 'zod';
import type { Permission } from '$lib/auth/permissions';
import { API_ROOT } from '$lib/api';
import { Id } from '$lib/schemas';
import { Me, MeChanges, MyBand, NewPasswordCheck, PasswordCheck } from './account';
import { Member } from './band';
import { NewSong, Pins, Song, SongChanges, SongFile, SongsFolder, Tags } from './songbook';
import { Gig, GigChanges, Interaction, NewGig, NewInteraction, NewVenue, Place, Venue, VenueChanges } from './live';
import { After, Announcement, BackupManifest, BackupPath, HostInbox, HostMessages, Instance, LiveSession, Project, ProjectBackup, Seat, SeatInbox, SeatMessages } from './backline';

// The API (docs/api.md): every operation, keyed by its method and its path under API_ROOT as SvelteKit names the
// route, with who may call it and the shape of what goes in and out. The hook authorizes by it, `endpoint()` parses
// by it, `api()` is typed by it, and /api/v1/openapi.json describes it.

/** Who may call an operation: who has `permission`, or anyone */
type Guard = { permission: Permission, public?: never } | { public: true, permission?: never };

export type Operation = Guard & {
    summary: string;
    params?: z.ZodObject; // the path's
    query?: z.ZodObject;
    body?: z.ZodType | 'file'; // JSON, or a file's bytes
    response?: z.ZodType | 'file'; // with status 200; without one, 204
};

const band = z.object({ band: Id.describe("The band's id") });
const song = band.extend({ song: Id.describe("The song's id") });
const songFile = song.extend({ path: z.string().min(1).max(4096).describe('Relative to the song folder') });
const venue = band.extend({ venue: Id.describe("The venue's id") });
const venueLink = venue.extend({ link: Id.describe("The link's id") });
const gig = band.extend({ gig: Id.describe("The gig's id") });
const seat = band.extend({ seat: z.string().regex(/^[0-9a-f]{16}$/).describe("The seat's id") });
const backup = band.extend({ project: Project });
const backupFile = backup.extend({ path: BackupPath });
const soundfontFile = z.object({ soundfont: z.string().min(1).max(255).describe('Its name'), file: z.string().min(1).max(255) });
const picture = z.object({ id: z.guid().describe("The picture's id") });

/** Where a song is: its operations' params */
export type SongParams = z.output<typeof song>;

export const routes = {
    'GET /openapi.json': { public: true, summary: 'This API, in OpenAPI 3.1', response: z.record(z.string(), z.unknown()) },
    'POST /password-checks': { public: true, summary: 'Check a new password against data breaches', body: NewPasswordCheck, response: PasswordCheck },
    'GET /pictures/[id]': { public: true, summary: 'A picture: an avatar, a logo', params: picture, response: 'file' },
    'GET /soundfonts/[soundfont]/[file]': { permission: 'account.read', summary: "A file of one of the herd's soundfonts", params: soundfontFile, response: 'file' },

    'GET /me': { permission: 'account.read', summary: 'Your account', response: Me },
    'PATCH /me': { permission: 'account.write', summary: 'Change your account', body: MeChanges, response: Me },
    'GET /me/bands': { permission: 'account.read', summary: 'The bands you are in, by name', response: z.array(MyBand) },
    'GET /me/export': { permission: 'account.read', summary: 'What the herd keeps about you, as JSON', response: 'file' },

    'GET /bands/[band]/members': { permission: 'band.read', summary: "The band's members, by name", params: band, response: z.array(Member) },
    'GET /bands/[band]/export': {
        permission: 'band.manage', summary: "The band, as a ZIP: its records in band.json; its song files in songs/, when they're on herd storage",
        params: band, response: 'file',
    },

    'GET /bands/[band]/songs': { permission: 'songbook.read', summary: "The band's songs", params: band, response: z.array(Song) },
    'POST /bands/[band]/songs': { permission: 'songbook.write', summary: 'Add a song, with its folder', params: band, body: NewSong, response: Song },
    'POST /bands/[band]/songs/sync': { permission: 'songbook.read', summary: 'List the songs folder again, making it if missing', params: band, response: SongsFolder },
    'GET /bands/[band]/songs/[song]': { permission: 'songbook.read', summary: 'A song', params: song, response: Song },
    'PATCH /bands/[band]/songs/[song]': { permission: 'songbook.write', summary: "Change a song's title or artist; its folder keeps its name", params: song, body: SongChanges, response: Song },
    'DELETE /bands/[band]/songs/[song]': { permission: 'songbook.write', summary: 'Remove a song; its folder stays', params: song },
    'PUT /bands/[band]/songs/[song]/folder': { permission: 'songbook.write', summary: "Make the song's folder, if it's missing", params: song },
    'PUT /bands/[band]/songs/[song]/tags': { permission: 'songbook.write', summary: "Set the song's tags", params: song, body: Tags, response: Tags },
    'PUT /bands/[band]/songs/[song]/pins': { permission: 'songbook.write', summary: 'Set the files the song page opens with', params: song, body: Pins, response: Pins },
    'GET /bands/[band]/songs/[song]/files': {
        permission: 'songbook.read', summary: 'A folder of the song folder: folders first, then files, by name', params: song,
        query: z.object({ folder: z.string().max(4096).default('').describe('Relative to the song folder; by default, itself') }), response: z.array(SongFile),
    },
    'GET /bands/[band]/songs/[song]/files/[...path]': { permission: 'songbook.read', summary: 'A file of the song folder', params: songFile, response: 'file' },
    'POST /bands/[band]/songs/[song]/files/[...path]': { permission: 'songbook.write', summary: 'Upload a file, unless one is there (409)', params: songFile, body: 'file' },
    'PUT /bands/[band]/songs/[song]/files/[...path]': { permission: 'songbook.write', summary: 'Save a file, replacing it', params: songFile, body: 'file' },
    'DELETE /bands/[band]/songs/[song]/files/[...path]': { permission: 'songbook.write', summary: 'Delete a file, and unpin it', params: songFile },

    'GET /bands/[band]/venues': { permission: 'live.read', summary: "The band's venues", params: band, response: z.array(Venue) },
    'POST /bands/[band]/venues': { permission: 'live.write', summary: 'Add a venue', params: band, body: NewVenue, response: Venue },
    'GET /bands/[band]/venues/[venue]': { permission: 'live.read', summary: 'A venue', params: venue, response: Venue },
    'PATCH /bands/[band]/venues/[venue]': { permission: 'live.write', summary: "Change a venue's name or note", params: venue, body: VenueChanges, response: Venue },
    'PUT /bands/[band]/venues/[venue]/place': {
        permission: 'live.write', summary: 'Set where the venue is: its location, and the links found with it, which replace those of its previous place',
        params: venue, body: Place, response: Venue,
    },
    'DELETE /bands/[band]/venues/[venue]/links/[link]': { permission: 'live.write', summary: "Remove a venue's link", params: venueLink },
    'GET /bands/[band]/gigs': {
        permission: 'live.read', summary: "The band's gigs, by date", params: band,
        query: z.object({ venue: Id.optional().describe('Only those at this venue') }), response: z.array(Gig),
    },
    'POST /bands/[band]/gigs': { permission: 'live.write', summary: 'Add a gig', params: band, body: NewGig, response: Gig },
    'GET /bands/[band]/gigs/[gig]': { permission: 'live.read', summary: 'A gig', params: gig, response: Gig },
    'PATCH /bands/[band]/gigs/[gig]': { permission: 'live.write', summary: 'Change a gig', params: gig, body: GigChanges, response: Gig },
    'POST /bands/[band]/gigs/[gig]/interactions': { permission: 'live.write', summary: 'Add an interaction to the gig', params: gig, body: NewInteraction, response: Interaction },

    'PUT /bands/[band]/backline/live': { permission: 'backline.host', summary: "Go live as the band's Backline", params: band, body: Announcement, response: LiveSession },
    'GET /bands/[band]/backline/live/host': {
        permission: 'backline.host', summary: "Wait for what the browsers do (409: another Backline took over)", params: band,
        query: z.object({ instance: Instance, after: After }), response: HostInbox,
    },
    'POST /bands/[band]/backline/live/host': {
        permission: 'backline.host', summary: 'Send messages to browsers', params: band, query: z.object({ instance: Instance }), body: SeatMessages,
    },
    'POST /bands/[band]/backline/live/seats': { permission: 'backline.join', summary: 'Take a seat in the live session (503: it is full)', params: band, response: Seat },
    'GET /bands/[band]/backline/live/seats/[seat]': {
        permission: 'backline.join', summary: "Wait for Backline's messages (409: the person took a seat elsewhere; 410: take one again)", params: seat,
        query: z.object({ after: After }), response: SeatInbox,
    },
    'POST /bands/[band]/backline/live/seats/[seat]': { permission: 'backline.join', summary: 'Send messages to Backline', params: seat, body: HostMessages },
    'GET /bands/[band]/backline/backups/[project]': {
        permission: 'backline.host', summary: "Your backup of a project, in the band's storage", params: backup, response: ProjectBackup,
    },
    'PUT /bands/[band]/backline/backups/[project]': {
        permission: 'backline.host', summary: 'Say what your backup holds, once its files are up', params: backup, body: BackupManifest,
    },
    'PUT /bands/[band]/backline/backups/[project]/files/[...path]': {
        permission: 'backline.host', summary: 'Back up a file, replacing it (413: too large, or no room)', params: backupFile, body: 'file',
    },
    'DELETE /bands/[band]/backline/backups/[project]/files/[...path]': { permission: 'backline.host', summary: 'Delete a file of your backup', params: backupFile },
} as const satisfies Record<string, Operation>;

export type Routes = typeof routes;
export type OperationKey = keyof Routes;

/** The operation that SvelteKit's route `routeId`, under API_ROOT, serves for `method` */
export function operationOf(routeId: string, method: string): Operation | undefined {
    return (routes as Record<string, Operation>)[`${method} ${routeId.slice(API_ROOT.length)}`];
}
