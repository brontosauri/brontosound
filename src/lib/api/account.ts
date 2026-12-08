import { z } from 'zod';
import { BandRole } from '$lib/db/entities/band';
import { HerdRole } from '$lib/db/entities/user';

// The caller's account in the API: who they are, and the bands they're in

export const Me = z.object({
    id: z.number().int(),
    name: z.string(),
    handle: z.string().nullable().describe('Null until they pick one'),
    avatar: z.string().nullable().describe("Their picture's URL"),
    herdRole: z.enum(HerdRole),
    locale: z.string().nullable().describe("Their language and date format; null: the herd's"),
    soundfont: z.string().nullable().describe('The one last picked in the player, by name'),
}).meta({ id: 'Me', description: 'Your account' });

export const MeChanges = z.object({
    soundfont: z.string().min(1).max(500),
}).partial().meta({ id: 'MeChanges' });

export const MyBand = z.object({
    id: z.number().int(),
    handle: z.string(),
    name: z.string(),
    logo: z.string().nullable().describe("Its logo's URL"),
    role: z.enum(BandRole).describe('Yours'),
}).meta({ id: 'MyBand', description: 'A band you are in' });

export const NewPasswordCheck = z.object({
    password: z.string().min(1).max(1000),
}).meta({ id: 'NewPasswordCheck' });

export const PasswordCheck = z.object({
    warning: z.string().nullable().describe('Why not to pick it, when it appears in data breaches'),
}).meta({ id: 'PasswordCheck', description: "A new password, checked against data breaches when the herd checks them" });

export type Me = z.infer<typeof Me>;
export type MeChanges = z.infer<typeof MeChanges>;
export type MyBand = z.infer<typeof MyBand>;
export type NewPasswordCheck = z.infer<typeof NewPasswordCheck>;
export type PasswordCheck = z.infer<typeof PasswordCheck>;
