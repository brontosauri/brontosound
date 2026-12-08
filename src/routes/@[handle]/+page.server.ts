import { env } from '$env/dynamic/private';
import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { BandRole } from '$lib/dbEntities/band';
import { Id } from '$lib/schemas';
import { accessOf, authorize } from '$lib/server/access';
import { formAction } from '$lib/server/forms';
import { inviteUser } from '$lib/server/members';
import { findProfile } from '$lib/server/publicProfiles';
import { reportProfile, ReportForm } from '$lib/server/reports';
import type { Actions, PageServerLoad } from './$types';

// A band's or a person's public profile: open to visitors, as its owner chose
export const load = (async ({ params, locals, url }) => {
    const profile = await findProfile(params.handle, locals.access.user);
    if (!profile) error(404, 'Not found');
    return {
        profile,
        herdDomain: new URL(env.ORIGIN || url.origin).host, // handles end with it: @lucia@herd.example
    };
}) satisfies PageServerLoad;

export const actions = {
    // An owner invites this person to one of their bands
    invite: formAction('account.write', z.object({ band: Id, role: z.enum(BandRole) }), async ({ access, fields, event }) => {
        const { band, user } = authorize(await accessOf({ user: access.user, scopes: access.scopes, guestToken: null }, { id: fields.band }), 'members.manage');
        return { invited: await inviteUser(band, fields.role, user, event.params.handle!) };
    }),
    report: formAction('account.write', ReportForm, async ({ access, fields, event }) => {
        await reportProfile(event.params.handle!, fields, access.user);
        return { reported: true };
    }),
} satisfies Actions;
