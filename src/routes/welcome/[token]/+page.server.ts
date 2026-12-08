import { error, redirect } from '@sveltejs/kit';
import { formAction } from '$lib/server/forms';
import { herdSettings } from '$lib/server/herdSettings';
import { findHerdInvite } from '$lib/server/herdInvites';
import { acceptHerdInvite, AccountForm } from '$lib/server/registration';
import { termsCheckboxes } from '$lib/server/legal/acceptance';
import type { Actions, PageServerLoad } from './$types';

// A herd admin's invitation: open to visitors, whatever the herd's registrations
export const load = (async ({ params, locals }) => {
    const invite = await findHerdInvite(params.token);
    if (!invite) error(404, 'This invitation has expired, or was used already');
    return {
        pageTitle: `Welcome to ${herdSettings().herdName}`,
        email: invite.email,
        signedIn: !!locals.access.user,
        terms: termsCheckboxes(),
    };
}) satisfies PageServerLoad;

export const actions = {
    default: formAction('public', AccountForm, async ({ fields, event }) => {
        await acceptHerdInvite(event.params.token!, fields);
        redirect(303, '/signin?joined&redirectTo=%2Fhome');
    }),
} satisfies Actions;
