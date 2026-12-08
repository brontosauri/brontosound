import { redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { BandRole, type Band } from '$lib/db/entities/band';
import { bandAppUrl } from '$lib/urls';
import { Handle, Id } from '$lib/schemas';
import { formAction, NoFields } from '$lib/server/http/forms';
import { herdSettings, Registrations } from '$lib/server/herd/herdSettings';
import { bandLink, createLink, inputDay, LinkForm, revokeLink, updateLink, validUntilRange } from '$lib/server/herd/inviteLinks';
import { inviteUser, listInvites, listMembers, removeMember, revokeInvite, setInviteRole, setRole } from '$lib/server/bands/members';
import { memberSeats, roomLeft } from '$lib/server/herd/quotas';
import { authorize } from '$lib/server/http/access';
import { can } from '$lib/auth/permissions';
import type { Actions, PageServerLoad } from './$types';

export const load = (async ({ locals, url }) => {
    const { band } = authorize(locals.access, 'band.read');
    const manages = can(locals.access, 'members.manage');
    const forOwners = manages ? await ownerView(band, url.origin) : undefined;
    return {
        breadcrumb: [{ title: "Members", href: bandAppUrl(band.handle, "/members") }],
        members: await listMembers(band),
        ...forOwners,
    };
}) satisfies PageServerLoad;

/** What owners see besides: pending invites, seats and the invite link */
async function ownerView(band: Band, origin: string) {
    const link = await bandLink(band);
    const { taken, limit } = await memberSeats(band);
    return {
        invites: (await listInvites(band)).map(({ id, role, user }) => ({ id, role, name: user.name, handle: user.handle })),
        seats: { taken, limit, left: roomLeft(limit, taken) },
        link: link && { url: `${origin}/join/${link.token}`, places: link.places, joined: link.joined, until: inputDay(link.expiresDate) },
        validUntil: validUntilRange(),
        herdMembersOnly: herdSettings().registrations == Registrations.CLOSED, // the link can't sign people up
    };
}

const Role = z.enum(BandRole);

export const actions = {
    setRole: formAction('members.manage', z.object({ member: Id, role: Role }), ({ access, fields }) =>
        setRole(access.band, fields.member, fields.role)),
    remove: formAction('members.manage', z.object({ member: Id }), ({ access, fields }) =>
        removeMember(access.band, fields.member)),
    invite: formAction('members.manage', z.object({ handle: Handle, role: Role }), async ({ access, fields }) => {
        await inviteUser(access.band, fields.role, access.user, fields.handle);
    }),
    setInviteRole: formAction('members.manage', z.object({ invite: Id, role: Role }), ({ access, fields }) =>
        setInviteRole(access.band, fields.invite, fields.role)),
    revokeInvite: formAction('members.manage', z.object({ invite: Id }), ({ access, fields }) =>
        revokeInvite(access.band, fields.invite)),
    createLink: formAction('members.manage', LinkForm, ({ access, fields }) => createLink(access.band, access.user, fields)),
    updateLink: formAction('members.manage', LinkForm, ({ access, fields }) => updateLink(access.band, fields)),
    revokeLink: formAction('members.manage', NoFields, ({ access }) => revokeLink(access.band)),
    // Anyone may leave, but the band keeps an owner
    leave: formAction('band.read', NoFields, async ({ access }) => {
        await removeMember(access.band, access.user.id);
        redirect(303, '/home');
    }),
} satisfies Actions;
