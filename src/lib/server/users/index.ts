import { IsNull, Not, QueryFailedError } from 'typeorm';
import TypeOrm from '$lib/db';
import { HerdRole, User } from '$lib/db/entities/user';
import { herdSettings } from '$lib/server/herd/herdSettings';
import { instanceConfig } from '$lib/server/instanceConfig';
import { isPasswordHash } from '$lib/server/auth/password';
import { DEFAULT_ADMIN_USERNAME, configPath } from '$lib/server/config';

export function normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
}

// The built-in admin is configured in config/config.json, so it can't be removed or suspended from the UI
export function isBuiltInAdmin(user: User): boolean {
    return user.username === DEFAULT_ADMIN_USERNAME;
}

export function isUniqueViolation(e: unknown): boolean {
    return e instanceof QueryFailedError && e.message.includes('UNIQUE constraint failed');
}

/** What the user signs in with, as shown to them */
export function loginOf(user: User): string {
    return user.handle ? `@${user.handle}` : user.email ?? user.username;
}

/** The user who signs in as `login`: their email, their handle (with or without @), or `admin` */
export async function findUserByLogin(login: string, withPasswordHash = false): Promise<User | null> {
    login = normalizeEmail(login);
    const query = (await TypeOrm.getRepository(User)).createQueryBuilder('user')
        .where('(LOWER(user.email) = :login OR LOWER(user.username) = :login OR user.handle = :handle)', { login, handle: login.replace(/^@/, '') });
    if (withPasswordHash) {
        query.addSelect('user.passwordHash');
    }
    return query.getOne();
}

/** The user, if not removed or suspended */
export async function findActiveUser(id: number): Promise<User | null> {
    const user = await (await TypeOrm.getRepository(User)).findOneBy({ id, removedDate: IsNull(), suspendedDate: IsNull() });
    return user && mayUseAccount(user) ? user : null;
}

// The built-in admin signs in only with its password: turning that off (`adminPasswordSignIn`) disables the account
export function mayUseAccount(user: User): boolean {
    return user.username !== DEFAULT_ADMIN_USERNAME || herdSettings().adminPasswordSignIn;
}

// Creates or updates the built-in herd admin from config/config.json; called at startup. Fails if the hash is
// missing, unless `adminPasswordSignIn` is off
export async function ensureDefaultAdmin(): Promise<void> {
    const { adminPasswordHash } = instanceConfig();
    const { adminPasswordSignIn } = herdSettings();
    if (adminPasswordSignIn && !isPasswordHash(adminPasswordHash)) {
        throw new Error(`${configPath}: "adminPasswordHash" is missing or invalid. Generate it with: npm run hash-password`);
    }
    const passwordHash = isPasswordHash(adminPasswordHash) ? adminPasswordHash : null;
    const users = await TypeOrm.getRepository(User);
    if (!adminPasswordSignIn && !await users.existsBy({ herdRole: HerdRole.ADMIN, removedDate: IsNull(), username: Not(DEFAULT_ADMIN_USERNAME) })) {
        console.warn(`"adminPasswordSignIn" is off and there is no other herd admin: nobody can manage users or settings`);
    }
    const admin = await findUserByLogin(DEFAULT_ADMIN_USERNAME, true)
        ?? users.create({ username: DEFAULT_ADMIN_USERNAME, name: 'Admin', email: null, sessionVersion: 0 });
    if (admin.id && admin.passwordHash === passwordHash && admin.herdRole === HerdRole.ADMIN && !admin.removedDate) {
        return;
    }
    if (admin.id && admin.passwordHash !== passwordHash) {
        admin.sessionVersion++; // password changed in settings: sign out everywhere, and reset two-step (lost device)
        Object.assign(admin, { totpEnabled: false, totpSecret: null, totpLastStep: null });
    }
    Object.assign(admin, { passwordHash, herdRole: HerdRole.ADMIN, removedDate: null });
    await users.save(admin);
}
