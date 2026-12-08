import { redirect } from '@sveltejs/kit';
import { formAction, NoFields } from '$lib/server/http/forms';
import { acceptTerms, termsCheckboxes, TermsForm } from '$lib/server/herd/legal/acceptance';
import { herdSettings } from '$lib/server/herd/herdSettings';
import { deleteOwnAccount } from '$lib/server/herd/userAdmin';
import type { Actions, PageServerLoad } from './$types';

// After joining with Google, which asks for nothing: the Terms, before anything else (hooks.server.ts)
export const load = (async ({ locals }) => {
    if (!locals.access.user?.mustAcceptTerms) redirect(303, '/home');
    return { pageTitle: `Welcome to ${herdSettings().herdName}`, terms: termsCheckboxes() };
}) satisfies PageServerLoad;

/** Where they were going: a path on this site, else their profile */
const destination = (then: string | null) => then?.startsWith('/') && !then.startsWith('//') ? then : '/home';

// Until they accept, they have no permission (access.ts): only who they are
export const actions = {
    accept: formAction('public', TermsForm, async ({ access: { user }, fields, event }) => {
        if (!user) redirect(303, '/signin');
        await acceptTerms(user, fields);
        redirect(303, destination(event.url.searchParams.get('then')));
    }),
    // Not accepting: the account Google created goes
    decline: formAction('public', NoFields, async ({ access: { user } }) => {
        if (user?.mustAcceptTerms) await deleteOwnAccount(user);
        redirect(303, '/');
    }),
} satisfies Actions;
