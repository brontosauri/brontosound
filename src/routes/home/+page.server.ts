import { redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { authorize } from '$lib/server/access';
import { formAction } from '$lib/server/forms';
import { Id } from '$lib/schemas';
import { listMyBands } from '$lib/server/account';
import { pictureUrl } from '$lib/server/pictures';
import { acceptUserInvite, declineInvite, invitesFor } from '$lib/server/members';
import { bandAppUrl } from '$lib/misc';
import type { Actions, PageServerLoad } from './$types';

// Your invites and bands
export const load = (async ({ locals }) => {
    const { user } = authorize(locals.access, 'account.read');
    return {
        signedInWith: (await locals.auth())?.provider, // how, of the ways in (auth.ts)
        bands: await listMyBands(user),
        invites: (await invitesFor(user)).map(({ id, role, expiresDate, band, createdBy }) =>
            ({ id, role, expiresDate, bandName: band.name, bandLogo: pictureUrl(band.logo), by: createdBy?.name ?? null })),
    };
}) satisfies PageServerLoad;

const InviteForm = z.object({ invite: Id });

export const actions = {
    acceptInvite: formAction('account.write', InviteForm, async ({ access, fields }) => {
        const band = await acceptUserInvite(access.user, fields.invite);
        redirect(303, bandAppUrl(band.handle));
    }),
    declineInvite: formAction('account.write', InviteForm, ({ access, fields }) => declineInvite(access.user, fields.invite)),
} satisfies Actions;
