import { redirect } from '@sveltejs/kit';
import { formAction } from '$lib/server/http/forms';
import { googleClient, herdSettings } from '$lib/server/herd/herdSettings';
import { joiningBand } from '$lib/server/herd/inviteLinks';
import { mayJoin, register, rememberInvite, SignUpForm } from '$lib/server/auth/registration';
import { sendEmailConfirmation } from '$lib/server/herd/emailLinks';
import { termsCheckboxes } from '$lib/server/herd/legal/acceptance';
import type { Actions, PageServerLoad } from './$types';

// Joining the herd: open to visitors, as registrations allow. `?invite=<token>`: with a band's invite link
export const load = (async ({ url, cookies, locals }) => {
    if (locals.access.user) redirect(303, '/home');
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
    default: formAction('public', SignUpForm, async ({ fields, event: { url } }) => {
        const token = url.searchParams.get('invite');
        const user = await register(fields, token);
        if (user.unconfirmedEmail) await sendEmailConfirmation(user, url.origin);
        const done = user.unconfirmedEmail ? 'confirm' : 'joined';
        const invite = token ? `&invite=${token}` : '';
        redirect(303, `/signin?${done}${invite}`);
    }),
} satisfies Actions;
