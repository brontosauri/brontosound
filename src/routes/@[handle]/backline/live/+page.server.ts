import { fail } from '@sveltejs/kit';
import { admitGuest, liveBackline, mayEnter } from '$lib/server/backline/liveSession';
import { findBand, isMember } from '$lib/server/bands';
import { countLoginAttempt, MAX_LOGIN_ATTEMPTS } from '$lib/server/users';
import { bandBacklineUrl } from '$lib/misc';
import { GUEST_COOKIE } from './guestCookie';
import type { Actions, PageServerLoad } from './$types';

// The band's live session: its members get in, and visitors with the PIN while Backline shares publicly. Any handle
// shows the same page, so it tells nobody which bands there are
export const load = (async ({ params, locals, cookies }) => {
    const band = await findBand(params.handle);
    const live = band && liveBackline(band.id);
    const member = !!live && !!locals.brontoSession && await isMember(locals.brontoSession.user.id, band.id);
    const admitted = !!live && mayEnter(band.id, member, cookies.get(GUEST_COOKIE));
    return {
        mailbox: bandBacklineUrl(params.handle, '/client'),
        page: admitted ? live.page : null, // the remote, as the live Backline sent it
        asksPin: !!live?.public && !admitted,
    };
}) satisfies PageServerLoad;

export const actions = {
    default: async ({ params, request, cookies, getClientAddress }) => {
        const pin = String((await request.formData()).get('pin') ?? '');
        if (countLoginAttempt(`backline|${getClientAddress()}`) > MAX_LOGIN_ATTEMPTS) {
            return fail(429, { pinError: 'Too many attempts. Try again in 15 minutes.' });
        }
        const band = await findBand(params.handle);
        const token = band && admitGuest(band.id, pin);
        if (!token) {
            return fail(400, { pinError: 'Wrong PIN' });
        }
        cookies.set(GUEST_COOKIE, token, { path: bandBacklineUrl(params.handle), maxAge: 12 * 60 * 60 });
    },
} satisfies Actions;
