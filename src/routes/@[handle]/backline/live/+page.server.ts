import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { formAction } from '$lib/server/http/forms';
import { admission, admitGuest, GUEST_COOKIE, liveBackline } from '$lib/server/bands/backline/liveSession';
import { findBand } from '$lib/server/bands';
import { can } from '$lib/auth/permissions';
import { countLoginAttempt, MAX_LOGIN_ATTEMPTS } from '$lib/server/auth/signIn';
import type { Actions, PageServerLoad } from './$types';

// The band's live session: its members get in while Backline lets them, and visitors with the PIN while it shares
// publicly. Any handle shows the same page, so it tells nobody which bands there are
export const load = (async ({ params, locals }) => {
    const band = await findBand({ handle: params.handle });
    const live = band && liveBackline(band.id);
    const { membership, guestToken } = locals.access;
    const admitted = !!live && can(locals.access, 'backline.join') && !!admission(band.id, !!membership, guestToken);
    return {
        bandId: band?.id ?? null,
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
        cookies.set(GUEST_COOKIE, token, { path: '/', maxAge: 12 * 60 * 60 });
    }, 'pinError'),
} satisfies Actions;
