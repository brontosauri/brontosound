import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { formAction } from '$lib/server/http/forms';
import { sendPasswordReset } from '$lib/server/herd/emailLinks';
import { emailReady } from '$lib/server/herd/mail';
import { countLoginAttempt, MAX_LOGIN_ATTEMPTS } from '$lib/server/auth/signIn';
import type { Actions, PageServerLoad } from './$types';

// "Forgot your password?": a link by email, when the herd has outgoing email
export const load = (() => {
    if (!emailReady()) error(404, "This herd can't send email: ask its admins for a new password link");
}) satisfies PageServerLoad;

export const actions = {
    default: formAction('public', z.object({ email: z.string() }), async ({ fields, event }) => {
        if (countLoginAttempt(`forgot|${event.getClientAddress()}`) > MAX_LOGIN_ATTEMPTS) {
            error(429, 'Too many requests from here. Try again in 15 minutes.');
        }
        await sendPasswordReset(fields.email, event.url.origin);
        return { sent: true }; // the same whether or not there's such an account
    }),
} satisfies Actions;
