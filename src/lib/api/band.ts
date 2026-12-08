import { z } from 'zod';
import { BandRole } from '$lib/db/entities/band';

// A band in the API: who is in it

export const Member = z.object({
    id: z.number().int().describe("The person's"),
    name: z.string(),
    handle: z.string().nullable(),
    avatar: z.string().nullable().describe("Their picture's URL"),
    role: z.enum(BandRole),
    joined: z.iso.datetime(),
}).meta({ id: 'Member', description: 'A person in the band, with their role' });

export type Member = z.infer<typeof Member>;
