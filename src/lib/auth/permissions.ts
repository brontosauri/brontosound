// What a caller may do (docs/authentication.md). The server works it out once per request from however they signed
// in (server/access.ts) and checks it with `authorize()` alone; the UI hides what `can()` says they can't do.

/** On the herd, and on the caller's own account: a signed-in person's */
export type HerdPermission = 'account.read' | 'account.write' | 'herd.admin';

/** Inside a band: its members', by their role */
export type MemberPermission =
    'band.read' | 'band.manage' | 'members.manage' | 'songbook.read' | 'songbook.write' | 'live.read' | 'live.write' | 'backline.host';

/** Inside a band: a live guest's, who typed the PIN of its live Backline; members have them too */
export type GuestPermission = 'backline.join';

export type BandPermission = MemberPermission | GuestPermission;
export type Permission = HerdPermission | BandPermission;

const HERD_PERMISSIONS: readonly Permission[] = ['account.read', 'account.write', 'herd.admin'] satisfies HerdPermission[];

export const isBandPermission = (permission: Permission): permission is BandPermission => !HERD_PERMISSIONS.includes(permission);

/** Whether the caller (the `permissions` of their page data, or their Access) may do it */
export function can(caller: { permissions: ReadonlySet<Permission> } | null | undefined, permission: Permission): boolean {
    return !!caller?.permissions.has(permission);
}
