import { changePassword, countLoginAttempt, verifyCurrentPassword, getProfile, MAX_LOGIN_ATTEMPTS, newPasswordProblem, signOutEverywhere, TooManyLoginAttempts } from '$lib/server/users';
import { authorize } from '$lib/server/access';
import { confirmTwoStep, resetTwoStep, startTwoStepSetup, twoStepSetupUri, useTwoStepCode } from '$lib/server/twoStep';
import QRCode from 'qrcode';
import { listLinks, removeLink } from '$lib/server/backline/links';
import { createPersonalToken, listTokens, revokeToken, TokenForm } from '$lib/server/apiTokens';
import { DetailsForm, ProfileForm, saveAvatar, saveDetails, saveProfile } from '$lib/server/profile';
import { deleteOwnAccount } from '$lib/server/userAdmin';
import { formAction, NoFields } from '$lib/server/forms';
import { PictureForm } from '$lib/server/pictures';
import { Id } from '$lib/schemas';
import { error, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import type { Actions, PageServerLoad } from './$types';

export const load = (async ({ locals }) => {
    const { user } = authorize(locals.access, 'account.read');
    const profile = await getProfile(user.id);
    return {
        pageTitle: "Your profile",
        breadcrumb: [{title: "Your profile"}],
        profile,
        twoStepSetup: await twoStepSetupView(user.id, profile.login),
        tokens: await listTokens(user),
        backlineLinks: await listLinks(user.id),
    };
}) satisfies PageServerLoad;

/** While two-step is being set up: the QR code and key for the authenticator app */
async function twoStepSetupView(userId: number, login: string) {
    const uri = await twoStepSetupUri(userId, login);
    return uri ? { qr: await QRCode.toDataURL(uri, { margin: 1, width: 180 }), secret: new URL(uri).searchParams.get('secret')! } : null;
}

const WRONG_CODE = 'Wrong code. Enter the one your app shows now.';
const TOO_MANY_ATTEMPTS = 'Too many attempts. Try again in 15 minutes.';

/** Refuses a wrong current password, and guessing it */
async function checkCurrentPassword(userId: number, password: string): Promise<void> {
    try {
        if (!await verifyCurrentPassword(userId, password)) error(400, 'Current password is wrong');
    } catch (e) {
        if (e instanceof TooManyLoginAttempts) error(429, TOO_MANY_ATTEMPTS);
        throw e;
    }
}

/** Refuses guessing two-step codes */
function checkCodeAttempts(userId: number): void {
    if (countLoginAttempt(`two-step:${userId}`) > MAX_LOGIN_ATTEMPTS) error(429, TOO_MANY_ATTEMPTS);
}

const PasswordForm = z.object({
    currentPassword: z.string().default(''), // users who only signed in with Google have none yet
    newPassword: z.string(),
    confirmPassword: z.string(),
});

const CodeForm = z.object({ code: z.string().max(20).default('') });

export const actions = {
    saveDetails: formAction('account.write', DetailsForm, ({ access, fields }) => saveDetails(access.user, fields)),
    saveProfile: formAction('account.write', ProfileForm, ({ access, fields }) => saveProfile(access.user, fields)),
    uploadAvatar: formAction('account.write', PictureForm, ({ access, fields }) => saveAvatar(access.user, fields.picture)),
    deleteAccount: formAction('account.write', z.object({ confirmation: z.literal('delete', 'Type "delete" to confirm') }), async ({ access }) => {
        await deleteOwnAccount(access.user);
        redirect(303, '/');
    }, 'deleteError'),

    changePassword: formAction('account.write', PasswordForm, async ({ access: { user }, fields }) => {
        const profile = await getProfile(user.id);
        if (profile.isDefaultAdmin) error(400, 'This password is set in config.json');
        if (profile.hasPassword) await checkCurrentPassword(user.id, fields.currentPassword);
        if (fields.newPassword !== fields.confirmPassword) error(400, "New passwords don't match");
        const problem = await newPasswordProblem(fields.newPassword);
        if (problem) error(400, problem);
        await changePassword(user.id, fields.newPassword);
        redirect(303, '/signin?passwordChanged');
    }),

    signOutEverywhere: formAction('account.write', NoFields, async ({ access }) => {
        await signOutEverywhere(access.user.id);
        redirect(303, '/signin');
    }),

    startTwoStep: formAction('account.write', NoFields, async ({ access: { user } }) => {
        if (!(await getProfile(user.id)).hasPassword) error(400, 'Set a password first: two-step verification is for password sign-in');
        await startTwoStepSetup(user.id);
    }, 'twoStepError'),

    confirmTwoStep: formAction('account.write', CodeForm, async ({ access: { user }, fields }) => {
        checkCodeAttempts(user.id);
        if (!await confirmTwoStep(user.id, fields.code)) error(400, WRONG_CODE);
        await signOutEverywhere(user.id); // the other sessions never gave a code
        redirect(303, '/signin?twoStepOn');
    }, 'twoStepError'),

    // Turns two-step off with a code, or cancels setting it up
    turnOffTwoStep: formAction('account.write', CodeForm, async ({ access: { user }, fields }) => {
        if ((await getProfile(user.id)).twoStepEnabled) {
            checkCodeAttempts(user.id);
            if (!await useTwoStepCode(user.id, fields.code)) error(400, WRONG_CODE);
        }
        await resetTwoStep(user.id);
    }, 'twoStepError'),

    createToken: formAction('account.write', TokenForm, async ({ access, fields }) => {
        return { token: await createPersonalToken(access.user, fields) };
    }, 'tokenError'),
    revokeToken: formAction('account.write', z.object({ id: Id }), ({ access, fields }) => revokeToken(access.user, fields.id)),

    unlinkBackline: formAction('account.write', z.object({ id: Id }), ({ access, fields }) => removeLink(access.user.id, fields.id)),
} satisfies Actions;
