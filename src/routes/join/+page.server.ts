import { fail, isHttpError, redirect } from '@sveltejs/kit';
import { googleClient, herdSettings } from '$lib/server/herdSettings';
import { joiningBand } from '$lib/server/inviteLinks';
import { mayJoin, register, rememberInvite } from '$lib/server/registration';
import { sendEmailConfirmation } from '$lib/server/emailLinks';
import { termsAcceptance, termsCheckboxes } from '$lib/server/legal/acceptance';
import type { Actions, PageServerLoad } from './$types';

// Joining the herd: open to visitors, as registrations allow. `?invite=<token>`: with a band's invite link
export const load = (async ({ url, cookies, locals }) => {
    if (locals.brontoSession) redirect(303, '/home');
    const token = url.searchParams.get('invite');
    const link = await rememberInvite(cookies, token);
    const { registrations, contactEmail } = herdSettings();
    return {
        pageTitle: `Join ${herdSettings().herdName}`,
        mayJoin: await mayJoin(token),
        registrations,
        joining: link && joiningBand(link),
        terms: termsCheckboxes(),
        contactEmail,
        googleSignIn: !!googleClient(),
    };
}) satisfies PageServerLoad;

export const actions = {
    default: async ({ request, url }) => {
        const form = await request.formData();
        const token = url.searchParams.get('invite');
        let user;
        try {
            const acceptance = await termsAcceptance(form);
            user = await register({ name: form.get('name'), handle: form.get('handle'), email: form.get('email'), password: form.get('password'), ...acceptance }, token);
            if (user.unconfirmedEmail) await sendEmailConfirmation(user, url.origin);
        } catch (e) {
            if (isHttpError(e)) return fail(e.status, { error: e.body.message });
            throw e;
        }
        redirect(303, `/signin?${user.unconfirmedEmail ? 'confirm' : 'joined'}${token ? `&invite=${token}` : ''}`);
    },
} satisfies Actions;
