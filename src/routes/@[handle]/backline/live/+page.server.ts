import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { formAction } from '$lib/server/forms';
import { admitGuest, GUEST_COOKIE, liveBackline } from '$lib/server/backline/liveSession';
import { findBand } from '$lib/server/bands';
import { can } from '$lib/permissions';
import { countLoginAttempt, MAX_LOGIN_ATTEMPTS } from '$lib/server/users';
import { bandBacklineUrl } from '$lib/misc';
import type { Actions, PageServerLoad } from './$types';

// The band's live session: its members get in, and visitors with the PIN while Backline shares publicly. Any handle
// shows the same page, so it tells nobody which bands there are
export const load = (async ({ params, locals }) => {
    const band = await findBand({ handle: params.handle });
    const live = band && liveBackline(band.id);
    const admitted = !!live && can(locals.access, 'backline.join');
    return {
        mailbox: bandBacklineUrl(params.handle, '/client'),
        page: admitted ? live.page : null, // the remote, as the live Backline sent it
        asksPin: !!live?.public && !admitted,
    };
}) satisfies PageServerLoad;

export const actions = {
    default: formAction('public', z.object({ pin: z.string().max(20) }), async ({ fields, event: { params, cookies, getClientAddress } }) => {
        if (countLoginAttempt(`backline|${getClientAddress()}`) > MAX_LOGIN_ATTEMPTS) error(429, 'Too many attempts. Try again in 15 minutes.');
        const band = await findBand({ handle: params.handle! });
        const token = band && admitGuest(band.id, fields.pin);
        if (!token) error(400, 'Wrong PIN');
        cookies.set(GUEST_COOKIE, token, { path: bandBacklineUrl(params.handle!), maxAge: 12 * 60 * 60 });
    }, 'pinError'),
} satisfies Actions;
