import { redirect } from '@sveltejs/kit';
import { authorize } from '$lib/server/http/access';
import { bandAppUrl } from '$lib/urls';
import { listMemberships } from '$lib/server/bands/members';
import type { PageServerLoad } from './$types';

// The addresses of before bands: your band's pages if you're in one, else Home
export const load = (async ({ locals, params }) => {
    const memberships = await listMemberships(authorize(locals.access, 'account.read').user.id);
    if (memberships.length != 1) redirect(303, '/home');
    const page = params.rest ? `/${params.rest}` : '';
    redirect(303, bandAppUrl(memberships[0].band.handle, page));
}) satisfies PageServerLoad;
