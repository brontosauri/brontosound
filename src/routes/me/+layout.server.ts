import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load = (async ({ locals }) => {
    if (!locals.brontoSession) redirect(303, '/signin');
}) satisfies LayoutServerLoad;
