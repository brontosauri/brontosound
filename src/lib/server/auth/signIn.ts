import { CredentialsSignin } from '@auth/sveltekit';
import { getRequestEvent } from '$app/server';
import TypeOrm from '$lib/db';
import { User, UserAccount } from '$lib/db/entities/user';
import { herdSettings } from '$lib/server/herd/herdSettings';
import { hashPassword, MAX_PASSWORD_LENGTH, PasswordCheckBusy, verifyPassword } from '$lib/server/auth/password';
import { addressBlocked, loginWait, recordFailure, recordSuccess } from '$lib/server/auth/loginThrottle';
import { useTwoStepCode } from '$lib/server/auth/twoStep';
import { findUserByLogin, mayUseAccount, normalizeEmail } from '$lib/server/users';

export class TooManyLoginAttempts extends CredentialsSignin {
    code = 'too_many_attempts';
}

// This login failed repeatedly: it may try again in a minute at most (see loginThrottle.ts)
export class LoginCoolingDown extends CredentialsSignin {
    code = 'slow_down';
}

// The password was right, and the user has two-step verification: the code from their app is needed too
export class TwoStepRequired extends CredentialsSignin {
    code = 'two_step_required';
}

export class TwoStepInvalid extends CredentialsSignin {
    code = 'two_step_invalid';
}

// The password was right, but the account's email isn't confirmed yet (herd setting `confirmEmails`)
export class EmailUnconfirmed extends CredentialsSignin {
    code = 'unconfirmed';
}

// The password was right, but admins suspended the account: they're told why
export class AccountSuspended extends CredentialsSignin {
    code = 'suspended';
    constructor(public reason: string) { super(); }
}

// Too many sign-ins at once (see MAX_QUEUED_SCRYPT): nothing was checked
export class SignInBusy extends CredentialsSignin {
    code = 'busy';
}

// Compared against when the login matches no user, so response time doesn't reveal which emails exist
let dummyHash: Promise<string> | null = null;

// Brute-force guard: at most MAX_LOGIN_ATTEMPTS per key per window, reset on success. Sign-in keys include the
// client address, so nobody can lock out a known login (like `admin`) for everyone
export const MAX_LOGIN_ATTEMPTS = 10;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const loginAttempts = new Map<string, { count: number, windowStart: number }>();

function clientAddress(): string {
    try {
        return getRequestEvent().getClientAddress();
    } catch {
        return 'unknown';
    }
}

export function countLoginAttempt(key: string): number {
    const now = Date.now();
    if (loginAttempts.size > 10_000) {
        loginAttempts.forEach((entry, key) => now - entry.windowStart > LOGIN_WINDOW_MS && loginAttempts.delete(key));
    }
    const entry = loginAttempts.get(key);
    if (!entry || now - entry.windowStart > LOGIN_WINDOW_MS) {
        loginAttempts.set(key, { count: 1, windowStart: now });
        return 1;
    }
    return ++entry.count;
}

/** The user, if the password (and with two-step, the code) is right. Throttled; throws to ask for a code. */
export async function authenticateWithPassword(login: string, password: string, code = ''): Promise<User | null> {
    if (!login || !password || password.length > MAX_PASSWORD_LENGTH) {
        return null;
    }
    login = normalizeEmail(login);
    const address = clientAddress();
    const attemptKey = `${address}|${login}`;
    if (countLoginAttempt(attemptKey) > MAX_LOGIN_ATTEMPTS || addressBlocked(address, herdSettings().failedSignInsPerAddress)) {
        throw new TooManyLoginAttempts();
    }
    if (loginWait(login) > 0) {
        throw new LoginCoolingDown();
    }
    const user = await findUserByLogin(login, true);
    let valid = false;
    try {
        if (user && !user.removedDate && user.passwordHash && mayUseAccount(user)) {
            valid = await verifyPassword(password, user.passwordHash);
        } else {
            await verifyPassword(password, await (dummyHash ??= hashPassword('dummy'))); // takes as long as a real check
        }
    } catch (e) {
        throw e instanceof PasswordCheckBusy ? new SignInBusy() : e;
    }
    if (!valid || !user) {
        recordFailure(login, address);
        return null;
    }
    if (user.suspendedDate) {
        throw new AccountSuspended(user.suspensionReason ?? '');
    }
    if (user.unconfirmedEmail) {
        throw new EmailUnconfirmed();
    }
    if (user.totpEnabled) {
        if (!code) {
            throw new TwoStepRequired();
        }
        if (!await useTwoStepCode(user.id, code)) {
            recordFailure(login, address);
            throw new TwoStepInvalid();
        }
    }
    loginAttempts.delete(attemptKey);
    recordSuccess(login);
    return user;
}

// For signed-in users confirming their password: throttled per user, separately from sign-in
export async function verifyCurrentPassword(id: number, password: string): Promise<boolean> {
    const attemptKey = `user:${id}`;
    if (countLoginAttempt(attemptKey) > MAX_LOGIN_ATTEMPTS) {
        throw new TooManyLoginAttempts();
    }
    const user = await (await TypeOrm.getRepository(User)).createQueryBuilder('user')
        .addSelect('user.passwordHash')
        .where('user.id = :id', { id })
        .getOne();
    if (!user?.passwordHash || password.length > MAX_PASSWORD_LENGTH || !await verifyPassword(password, user.passwordHash)) {
        return false;
    }
    loginAttempts.delete(attemptKey);
    return true;
}

export async function findUserByAccount(provider: string, providerAccountId: string): Promise<User | null> {
    const account = await (await TypeOrm.getRepository(UserAccount)).findOne({
        where: { provider, providerAccountId },
        relations: { user: true },
    });
    return account && !account.user.removedDate && !account.user.suspendedDate ? account.user : null;
}

// Returns the user behind an external account, linking it first if it is new and `verifiedEmail` matches an active user
export async function findOrLinkUser(provider: string, providerAccountId: string, verifiedEmail: string): Promise<User | null> {
    const linkedUser = await findUserByAccount(provider, providerAccountId);
    if (linkedUser) {
        return linkedUser;
    }
    const user = await findUserByLogin(verifiedEmail, true);
    if (!user?.email || user.removedDate || user.suspendedDate || normalizeEmail(user.email) !== normalizeEmail(verifiedEmail)) {
        return null;
    }
    // orIgnore: a concurrent sign-in may have just linked it
    await (await TypeOrm.getRepository(UserAccount)).createQueryBuilder().insert()
        .values({ user: { id: user.id }, provider, providerAccountId, email: normalizeEmail(verifiedEmail) })
        .orIgnore()
        .execute();
    return findUserByAccount(provider, providerAccountId);
}

// Ends all the user's sessions, current one included: they carry the old `sessionVersion`
export async function signOutEverywhere(id: number): Promise<void> {
    await (await TypeOrm.getRepository(User)).increment({ id }, 'sessionVersion', 1);
}
