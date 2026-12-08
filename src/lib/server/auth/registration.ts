import { error, type Cookies } from '@sveltejs/kit';
import { z } from 'zod';
import { getRequestEvent } from '$app/server';
import TypeOrm from '$lib/db';
import type { InviteLink } from '$lib/db/entities/band';
import { HerdRole, User, UserAccount } from '$lib/db/entities/user';
import { Email, Handle } from '$lib/schemas';
import { claimHandle } from '../users/handles';
import { herdSettings, Registrations } from '../herd/herdSettings';
import { findHerdInvite, useHerdInvite } from '../herd/herdInvites';
import { findLink } from '../herd/inviteLinks';
import { hashPassword } from './password';
import { newToken } from './tokens';
import { checkSignUpRoom, recordSignUp } from './signUpLimit';
import { termsAcceptance, TermsForm, type TermsAcceptance } from '../herd/legal/acceptance';
import { findUserByLogin, isUniqueViolation, normalizeEmail } from '../users';
import { newPasswordProblem } from './newPassword';

// Joining the herd (/join), as its registrations allow: open, with a band's invite link, or not at all; or with
// a herd admin's invite (/welcome/<token>), whatever they allow

/**
 * The cookie that keeps an invite link's token while its visitor signs up or in: back at the link, signed in,
 * they join (/join/<token>). Google sign-ups need it too
 */
export const INVITE_COOKIE = 'joinInvite';

/** The working invite link a visitor signs up or in with, kept for when they're back at it */
export async function rememberInvite(cookies: Cookies, token: string | null): Promise<InviteLink | null> {
    const found = token ? await findLink(token) : null;
    if (!found || found.end) return null;
    cookies.set(INVITE_COOKIE, token!, { path: '/', httpOnly: true, sameSite: 'lax', maxAge: 60 * 60 });
    return found.link;
}

/** Whether someone may join now: registrations are open, or invite only and they hold a working invite link */
export async function mayJoin(inviteToken: string | null | undefined): Promise<boolean> {
    const { registrations } = herdSettings();
    return registrations == Registrations.OPEN
        || (registrations == Registrations.INVITE && !!inviteToken && (await findLink(inviteToken))?.end === null);
}

/** What everyone picks for a new account, and the Terms they accept (/welcome/<token>) */
export const AccountForm = z.object({
    name: z.string().trim().min(1, 'Your display name, please').max(100),
    handle: Handle,
    password: z.string(),
}).extend(TermsForm.shape);

/** Joining with an email (/join) */
export const SignUpForm = AccountForm.extend({ email: Email });

/** A new user with a password, refused when they may not join, or their address created enough accounts this hour */
export async function register(input: z.output<typeof SignUpForm>, inviteToken: string | null): Promise<User> {
    const address = getRequestEvent().getClientAddress();
    checkSignUpRoom(address);
    if (!await mayJoin(inviteToken)) error(403, "This herd isn't open to new people right now");
    const email = normalizeEmail(input.email);
    const account = await accountFields(input);
    return claimHandle(account.handle, async () => {
        if (await findUserByLogin(email)) error(409, 'There is already an account with this email: sign in instead');
        const user = await saveNewUser({ ...account, email, username: email, unconfirmedEmail: herdSettings().confirmEmails });
        recordSignUp(address);
        return user;
    });
}

/**
 * A new user from a herd admin's invite (herdInvites.ts), with its herd role and email: the link came there. A link
 * invite has none: they sign in with their handle
 */
export async function acceptHerdInvite(token: string, input: z.output<typeof AccountForm>): Promise<User> {
    const invite = await findHerdInvite(token);
    if (!invite) error(404, 'This invitation has expired, or was used already');
    const account = await accountFields(input);
    return claimHandle(account.handle, async () => {
        if (invite.email && await findUserByLogin(invite.email)) error(409, 'There is already an account with this email: sign in instead');
        await useHerdInvite(invite.id);
        return saveNewUser({ ...account, email: invite.email, username: invite.email ?? `no-email:${newToken()}`, herdRole: invite.herdRole });
    });
}

/** A new account's fields: the Terms accepted, the password checked and hashed */
async function accountFields({ name, handle, password, ...boxes }: z.output<typeof AccountForm>): Promise<Pick<User, 'name' | 'passwordHash'> & TermsAcceptance & { handle: string }> {
    const acceptance = await termsAcceptance(boxes);
    const problem = await newPasswordProblem(password);
    if (problem) error(400, problem);
    return { name, handle, passwordHash: await hashPassword(password), ...acceptance };
}

async function saveNewUser(fields: Partial<User>): Promise<User> {
    const users = await TypeOrm.getRepository(User);
    try {
        return await users.save(users.create({ herdRole: HerdRole.USER, ...fields }));
    } catch (e) {
        if (isUniqueViolation(e)) error(409, 'There is already an account with this email: sign in instead');
        throw e;
    }
}

/**
 * At a first Google sign-in with no account for its verified email: creates one, without a handle (they pick it),
 * if the herd lets people join now. Returns whether it did. They accept the Terms next (/accept)
 */
export async function joinWithGoogle(email: string, name: string, providerAccountId: string): Promise<boolean> {
    const event = getRequestEvent();
    if (await findUserByLogin(email) || !await mayJoin(event.cookies.get(INVITE_COOKIE))) {
        return false;
    }
    const user = await saveNewUser({ email, username: email, name: name.slice(0, 100) || email, mustAcceptTerms: true });
    await (await TypeOrm.getRepository(UserAccount)).insert({ user: { id: user.id }, provider: 'google', providerAccountId, email });
    return true;
}
