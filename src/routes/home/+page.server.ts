import { redirect } from '@sveltejs/kit';
import { bandSummary, listMemberships } from '$lib/server/bands';
import { acceptUserInvite, declineInvite, invitesFor } from '$lib/server/members';
import { bandAppUrl } from '$lib/misc';
import type { Actions, PageServerLoad } from './$types';

// Your invites and bands
export const load = (async ({ locals }) => {
    const { user } = locals.brontoSession!;
    return {
        bands: (await listMemberships(user.id)).map(bandSummary),
        invites: (await invitesFor(user)).map(({ id, role, expiresDate, band, createdBy }) =>
            ({ id, role, expiresDate, bandName: band.name, bandLogo: band.logo, by: createdBy?.name ?? null })),
    };
}) satisfies PageServerLoad;

export const actions = {
    acceptInvite: async ({ request, locals }) => {
        const band = await acceptUserInvite(locals.brontoSession!.user, Number((await request.formData()).get('invite')));
        redirect(303, bandAppUrl(band.handle));
    },
    declineInvite: async ({ request, locals }) => {
        await declineInvite(locals.brontoSession!.user, Number((await request.formData()).get('invite')));
        return {};
    },
} satisfies Actions;
