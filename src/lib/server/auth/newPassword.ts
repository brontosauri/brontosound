import TypeOrm from '$lib/db';
import { User } from '$lib/db/entities/user';
import { BreachedPasswords, herdSettings } from '$lib/server/herd/herdSettings';
import { hashPassword, passwordProblem } from '$lib/server/auth/password';
import { breachCount } from '$lib/server/auth/breachedPasswords';

/** What's wrong with a new password, or null: its length, or being found in data breaches when the herd refuses those */
export async function newPasswordProblem(password: string): Promise<string | null> {
    const problem = passwordProblem(password);
    if (problem || herdSettings().breachedPasswordCheck != BreachedPasswords.REFUSE) return problem;
    return breachWarning(password);
}

/** A warning for a new password found in data breaches, unless the herd doesn't check them */
export async function breachWarning(password: string): Promise<string | null> {
    const mode = herdSettings().breachedPasswordCheck;
    if (mode == BreachedPasswords.OFF) return null;
    const count = await breachCount(password);
    if (count === null) console.warn("Couldn't check a new password against known breaches: allowed");
    if (!count) return null;
    return mode == BreachedPasswords.REFUSE ? 'This password appears in data breaches. Choose another one.' : 'This password appears in data breaches: easy to guess.';
}

// Also signs the user out everywhere, current session included
export async function changePassword(id: number, password: string): Promise<void> {
    const passwordHash = await hashPassword(password);
    const db = await TypeOrm.getDb();
    await db.transaction(async manager => {
        await manager.update(User, id, { passwordHash });
        await manager.increment(User, { id }, 'sessionVersion', 1);
    });
}
