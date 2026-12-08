import { error, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { formAction } from '$lib/server/http/forms';
import { findPasswordLink, setPasswordWithLink } from '$lib/server/auth/passwordLinks';
import { loginOf } from '$lib/server/users';
import type { Actions, PageServerLoad } from './$types';

// A link a herd admin handed out: open to visitors
export const load = (async ({ params }) => {
    const link = await findPasswordLink(params.token);
    if (!link) error(404, 'This link has expired, or was used already');
    return { name: link.user.name, login: loginOf(link.user) };
}) satisfies PageServerLoad;

export const actions = {
    default: formAction('public', z.object({ password: z.string(), repeat: z.string() }), async ({ fields, event }) => {
        if (fields.password !== fields.repeat) error(400, "The passwords don't match");
        await setPasswordWithLink(event.params.token!, fields.password);
        redirect(303, '/signin?passwordChanged');
    }),
} satisfies Actions;
