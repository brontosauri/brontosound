import { z } from 'zod';

// Backline in the API (docs/backline.md): a band's live session, which the band's Backline hosts and browsers take seats
// in (messages pass as they are: this server never reads them); and members' backups of their Backline projects

const Message = z.string().max(100_000);

/** Where a mailbox's reader is: the number of the last message it got */
export const After = z.coerce.number().int().min(0).default(0).describe('The number of the last message received: those after it come');

/** Names one run of the Backline app, so a second one taking over is told apart from the first reconnecting */
export const Instance = z.string().min(1).max(100).describe('Names this run of Backline');

/** A mailbox's messages after `after`: at once if there are any, else as soon as one comes (25 s at most) */
function inbox<T extends z.ZodType>(item: T, id: string, description: string) {
    return z.object({ next: z.number().int().describe('The number of the newest message'), items: z.array(item) }).meta({ id, description });
}

export const Announcement = z.object({
    instance: Instance,
    members: z.boolean().describe('Band members get in, signed in as usual'),
    public: z.boolean().describe('Anyone with the PIN gets in'),
    pin: z.string().max(20),
    page: z.string().describe('The HTML of the remote the browsers show, in a sandboxed frame'),
}).meta({ id: 'Announcement', description: "Backline goes live for the band: who gets in, and what they see. It takes over from the band's other Backline" });

export const LiveSession = z.object({
    handle: z.string().describe("The band's: browsers join at /@<handle>/backline/live"),
    next: z.number().int().describe('The number of the newest message for Backline'),
    ice: z.array(z.string()).describe('STUN servers, for the direct path to the browsers'),
}).meta({ id: 'LiveSession', description: 'The live session Backline hosts' });

export const HostItem = z.object({
    seat: z.string(),
    joined: z.string().optional().describe('Who took the seat'),
    member: z.number().int().optional().describe("The band member's id, when a member took it as one; else a guest"),
    left: z.literal(true).optional(),
    message: Message.optional(),
}).meta({ id: 'HostItem', description: 'A browser took a seat, left it, or sent a message' });

export const HostInbox = inbox(HostItem, 'HostInbox', "What the band's browsers did");

export const SeatMessages = z.object({
    items: z.array(z.object({ seat: z.string(), message: Message })).max(1000),
}).meta({ id: 'SeatMessages', description: 'Messages for browsers, each to its seat' });

export const Seat = z.object({ id: z.string() }).meta({ id: 'Seat', description: "A browser's place in the live session" });

export const SeatInbox = inbox(Message, 'SeatInbox', "Backline's messages to the seat");

export const HostMessages = z.object({ items: z.array(Message).max(64) }).meta({ id: 'HostMessages', description: 'Messages for Backline' });

/** One entry of a folder, not hidden: hidden files stay out of backups, and the manifest is one */
const ENTRY = /^[^./\\\0][^/\\\0]*$/;

/** A project's folder name, which names its backup */
export const Project = z.string().max(255).regex(ENTRY, 'A folder name, not hidden').describe("The project folder's name");

/** A path inside a backup */
export const BackupPath = z.string().max(4096).refine(path => path.split('/').every(part => ENTRY.test(part)), 'Folder names, not hidden, joined by /')
    .describe('Relative to the project folder');

const BackedUpFiles = z.record(BackupPath, z.object({
    size: z.number().int().min(0).describe('Bytes'),
    modified: z.number().int().describe('When Backline saw it modified, ms since 1970'),
})).describe('Each file, by its path, as it was when it went up');

export const BackupManifest = z.object({ files: BackedUpFiles })
    .meta({ id: 'BackupManifest', description: 'What the backup holds now, written by Backline once its files are up' });

export const ProjectBackup = z.object({
    files: BackedUpFiles,
    at: z.iso.datetime().nullable().describe('When its manifest was last written; null before'),
    room: z.object({
        used: z.number().int().describe('Bytes'),
        limit: z.number().int().nullable().describe('Bytes; null: no limit'),
    }).nullable().describe("The band's herd storage; null when the band keeps its files on its own storage, which isn't counted"),
}).meta({ id: 'ProjectBackup', description: "Your backup of a project: what it holds, and the room the band's storage has" });

export const Backup = z.object({
    owner: z.string().describe("Its folder: the member's handle"),
    project: z.string(),
    bytes: z.number().int(),
    at: z.iso.datetime().nullable(),
}).meta({ id: 'Backup', description: "A member's backup of a project" });

export type Announcement = z.infer<typeof Announcement>;
export type BackupManifest = z.infer<typeof BackupManifest>;
export type ProjectBackup = z.infer<typeof ProjectBackup>;
export type Backup = z.infer<typeof Backup>;
export type LiveSession = z.infer<typeof LiveSession>;
