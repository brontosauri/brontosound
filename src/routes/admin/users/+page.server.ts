import { z } from 'zod';
import { HerdRole } from '$lib/db/entities/user';
import { authorize } from '$lib/server/http/access';
import { formAction } from '$lib/server/http/forms';
import { Email, Handle, Id } from '$lib/schemas';
import TypeOrm from '$lib/db';
import { User } from '$lib/db/entities/user';
import { passwordLinkFor } from '$lib/server/herd/emailLinks';
import { emailReady } from '$lib/server/herd/mail';
import { resetTwoStep } from '$lib/server/auth/twoStep';
import { createInviteLink, type Delivery, inviteByEmail, listHerdInvites, newInviteLink, sendAgain, withdrawInvite } from '$lib/server/herd/herdInvites';
import { listUsers, removeUser, renameUserHandle, restoreUser, setHerdRole, suspendUser } from '$lib/server/herd/userAdmin';
import { SuspensionReason } from '$lib/server/herd/suspensions';
import type { Actions, PageServerLoad } from './$types';

export const load = (async ({ locals }) => {
    authorize(locals.access, 'herd.admin');
    return {
        pageTitle: "Users",
        breadcrumb: [{ title: "Users" }],
        users: await listUsers(),
        invites: await listHerdInvites(),
        emailReady: emailReady(),
    };
}) satisfies PageServerLoad;

/** A set-password link for the user: emailed, or shown for the admin to pass on */
async function passwordLink(user: User, url: URL) {
    const link = await passwordLinkFor(user, url.origin);
    return 'url' in link ? { passwordLink: { name: user.name, url: link.url, notSent: link.notSent } } : { emailed: user.name };
}

const invited = ({ email, sent }: Delivery) => sent ? { invited: email } : { inviteNotSent: email };

const Role = z.enum(HerdRole);
const UserForm = z.object({ user: Id });
const InviteForm = z.object({ invite: Id });

export const actions = {
    invite: formAction('herd.admin', z.object({ email: Email, herdRole: Role }), async ({ access, fields, event }) =>
        invited(await inviteByEmail(fields.email, fields.herdRole, access.user, event.url.origin)), 'inviteError'),
    inviteLink: formAction('herd.admin', z.object({ herdRole: Role }), async ({ access, fields, event }) =>
        ({ inviteLink: await createInviteLink(fields.herdRole, access.user, event.url.origin) }), 'inviteError'),
    sendAgain: formAction('herd.admin', InviteForm, async ({ fields, event }) =>
        invited(await sendAgain(fields.invite, event.url.origin)), 'inviteError'),
    newInviteLink: formAction('herd.admin', InviteForm, async ({ fields, event }) =>
        ({ inviteLink: await newInviteLink(fields.invite, event.url.origin) }), 'inviteError'),
    withdrawInvite: formAction('herd.admin', InviteForm, ({ fields }) => withdrawInvite(fields.invite), 'inviteError'),
    setHerdRole: formAction('herd.admin', UserForm.extend({ herdRole: Role }), ({ access, fields }) =>
        setHerdRole(fields.user, fields.herdRole, access.user)),
    suspend: formAction('herd.admin', UserForm.extend({ reason: SuspensionReason }), ({ access, fields }) =>
        suspendUser(fields.user, access.user, fields.reason)),
    restore: formAction('herd.admin', UserForm, ({ fields }) => restoreUser(fields.user)),
    rename: formAction('herd.admin', UserForm.extend({ handle: Handle }), ({ fields }) => renameUserHandle(fields.user, fields.handle)),
    passwordLink: formAction('herd.admin', UserForm, async ({ fields, event }) =>
        passwordLink(await (await TypeOrm.getRepository(User)).findOneByOrFail({ id: fields.user }), event.url)),
    resetTwoStep: formAction('herd.admin', UserForm, ({ fields }) => resetTwoStep(fields.user)),
    remove: formAction('herd.admin', UserForm, ({ access, fields }) => removeUser(fields.user, access.user)),
} satisfies Actions;
