import type { Routes } from './routes';

// What a token may do (docs/authentication.md): its scopes, which are the permissions the API's operations need. A token
// does what its scopes allow, within what its person may

export type Scope = Extract<Routes[keyof Routes], { permission: string }>['permission'];

/** The scopes, as people grant them, in the order they are shown */
export const SCOPES: Record<Scope, string> = {
    'account.read': 'See your account, your bands and the soundfonts',
    'account.write': 'Change your account',
    'band.read': "See your bands' members",
    'band.manage': 'Export the bands you own',
    'songbook.read': 'See songs and their files',
    'songbook.write': 'Add, change and delete songs and their files',
    'live.read': 'See venues and gigs',
    'live.write': 'Add and change venues and gigs',
    'backline.host': "Host your bands' live sessions, and back up Backline projects to their storage",
    'backline.join': "Join your bands' live sessions",
};

export const SCOPE_NAMES = Object.keys(SCOPES) as Scope[];
