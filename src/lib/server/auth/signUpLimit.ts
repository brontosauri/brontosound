import { error } from '@sveltejs/kit';
import { herdSettings } from '../herd/herdSettings';

// Accounts created per client address, in memory: at most the herd's `signUpsPerAddress` per hour. Failed tries don't count

const WINDOW_MS = 60 * 60_000;
const signUps = new Map<string, number[]>(); // address → when its accounts were created

function recentSignUps(address: string, now: number): number[] {
    const recent = (signUps.get(address) ?? []).filter(time => now - time < WINDOW_MS);
    if (recent.length) signUps.set(address, recent); else signUps.delete(address);
    return recent;
}

/** Refuses (429) an address that created its hour's accounts already */
export function checkSignUpRoom(address: string, now = Date.now()): void {
    const limit = herdSettings().signUpsPerAddress;
    if (limit > 0 && recentSignUps(address, now).length >= limit) error(429, 'Too many new accounts from here. Try again in an hour');
}

export function recordSignUp(address: string, now = Date.now()): void {
    if (signUps.size > 10_000) signUps.forEach((_, key) => recentSignUps(key, now));
    signUps.set(address, [...recentSignUps(address, now), now]);
}
