import { z } from 'zod';

// The Songbook in the API: the band's songs, each with its folder in the band's songs folder (docs/songPage.md)

const Title = z.string().trim().min(1).max(500);
const Artist = z.string().trim().max(500);
const FilePath = z.string().max(4096).describe('Relative to the song folder, "/"-separated');

export const Pins = z.object({
    document: FilePath.nullable().describe('Opens in the viewer'),
    audio: FilePath.nullable().describe('Opens in the player'),
}).meta({ id: 'Pins', description: 'The files the song page opens with' });

export const Tags = z.array(z.string().trim().min(1).max(100)).max(100).meta({ id: 'Tags', description: 'Tag names' });

export const SongFile = z.object({
    name: z.string(),
    path: FilePath,
    isFolder: z.boolean(),
    size: z.number().int().optional().describe('Bytes; files only'),
}).meta({ id: 'SongFile', description: 'A file or folder of the song folder' });

export const Song = z.object({
    id: z.number().int(),
    title: z.string(),
    artist: z.string(),
    folder: z.string().describe('Its folder in the songs folder'),
    tags: z.array(z.string()),
    pins: Pins,
    added: z.iso.datetime(),
}).meta({ id: 'Song' });

export const NewSong = z.object({
    title: Title,
    artist: Artist.default(''),
    folder: z.string().max(255).optional().describe('A folder of the songs folder, existing or not: by default, the title'),
}).meta({ id: 'NewSong' });

export const SongChanges = z.object({ title: Title, artist: Artist }).partial().meta({ id: 'SongChanges' });

export const SongsFolder = z.object({
    path: z.string().describe("In the band's folder"),
    folders: z.array(z.string()).describe('Its folders, as last listed: songs, or ones to add'),
    synced: z.iso.datetime().nullable().describe('When it was listed'),
}).meta({ id: 'SongsFolder' });

export type Pins = z.infer<typeof Pins>;
export type Tags = z.infer<typeof Tags>;
export type SongFile = z.infer<typeof SongFile>;
export type Song = z.infer<typeof Song>;
export type NewSong = z.infer<typeof NewSong>;
export type SongChanges = z.infer<typeof SongChanges>;
export type SongsFolder = z.infer<typeof SongsFolder>;
