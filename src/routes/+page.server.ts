import { IsNull } from 'typeorm';
import { redirect } from '@sveltejs/kit';
import TypeOrm from '$lib/db';
import { Band } from '$lib/db/entities/band';
import { User, Visibility } from '$lib/db/entities/user';
import { herdSettings } from '$lib/server/herd/herdSettings';
import { pictureUrl } from '$lib/server/users/pictures';
import type { PageServerLoad } from './$types';

const BANDS_SHOWN = 8;

// The herd's home page: what it is, how to join, and its public bands. Signed in, your Home
export const load = (async ({ locals }) => {
    if (locals.access.user) redirect(303, '/home');
    const db = await TypeOrm.getDb();
    const [publicBands, bandCount, peopleCount] = await Promise.all([
        db.getRepository(Band).find({ where: { visibility: Visibility.PUBLIC, suspendedDate: IsNull() }, order: { name: 'ASC' } }),
        db.getRepository(Band).countBy({ suspendedDate: IsNull() }),
        db.getRepository(User).countBy({ removedDate: IsNull(), suspendedDate: IsNull() }),
    ]);
    const { tagline, registrations, contactEmail } = herdSettings();
    return {
        tagline, registrations, contactEmail, bandCount,
        peopleCount: peopleCount - 1, // not the built-in admin
        bands: publicBands.slice(0, BANDS_SHOWN).map(({ name, handle, logo }) => ({ name, handle, logo: pictureUrl(logo) })),
        moreBands: Math.max(0, publicBands.length - BANDS_SHOWN),
    };
}) satisfies PageServerLoad;
