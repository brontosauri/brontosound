# Authentication

Auth.js, configured in [src/auth.ts](../src/auth.ts). Two ways in:

- **Email or handle + password** — Credentials provider (the built-in admin signs in as `admin`, a handle nobody can take). Passwords are scrypt-hashed ([password.ts](../src/lib/server/auth/password.ts)). New passwords need 8 characters. `breachedPasswordCheck` (off by default) looks them up in data breaches, on blur and on save: `warn` shows a warning, `refuse` also refuses them. Only the first 5 characters of the password's SHA-1 go to Have I Been Pwned; when it can't be reached, the password is allowed. Throttled ([loginThrottle.ts](../src/lib/server/auth/loginThrottle.ts)): 10 attempts per login and client address per 15 minutes; after 5 failures of a login from anywhere, each try waits 1 s, 2 s, 4 s… up to a minute; with `failedSignInsPerAddress` (off by default), that many failures per address, whatever the login, block it.
- **Google SSO** — with Herd settings › Google sign-in (off by default) and the herd's OAuth client, redirect URI `<origin>/auth/callback/google`. Allowed if the Google account is already linked to a user, or its verified email matches a user (it then gets linked), or the herd lets new people join (it then creates the account, without a handle: they pick it in `/me`).

The session JWT carries `userId` and `sessionVersion`, signed with `authSecret` from `config/config.json`: without it, pages only show how to set up (`npm run init` generates it); the server won't start with a placeholder, and shows admins a warning bar in the app when it is under 32 characters. The `jwt` callback drops the session when the user is removed or their `sessionVersion` has changed.

Users change their profile and password at `/me` (header avatar). Changing the password signs them out everywhere, and so does **Sign out everywhere**. Users who only have Google can set a password there.

## Two-step verification

Users with a password can turn it on in their profile: password sign-in then also asks for a 6-digit code from an authenticator app (TOTP, [totp.ts](../src/lib/server/auth/totp.ts), [twoStep.ts](../src/lib/server/auth/twoStep.ts)). Each code works once; wrong codes count as failed sign-ins. Turning it on signs the user out everywhere. Google sign-in doesn't ask: Google has its own.

Lost device: a herd admin resets it in **Admin → Users**. For the default admin, changing `adminPasswordHash` resets it.

## API tokens

Scripts call the API ([api.md](api.md)) with a token, `Authorization: Bearer <token>`, made in Profile → Apps with a name and scopes; it is shown once, and only its hash is kept ([apiTokens.ts](../src/lib/server/auth/apiTokens.ts)). Scopes are the permissions the API's operations need ([scopes.ts](../src/lib/api/scopes.ts)): a token does what they allow, within what its person may. A token wins over cookies, and works on `/api/v1` only: pages and their forms (passwords, two-step, tokens) need a session. Profile → Apps lists tokens, with when each was last used (to the hour), and revokes them (a live session a token hosts ends with it); suspending or removing the person revokes them all.

Apps (Backline, mobile apps, MCP clients) get theirs with OAuth 2.1 ([oauth/](../src/lib/server/auth/oauth/)), found from `/.well-known/oauth-authorization-server` (RFC 8414), or from the `WWW-Authenticate` of the API's 401s, which points to `/.well-known/oauth-protected-resource` (RFC 9728):

- **Consent**: `/oauth/authorize` asks the person signed in (visitors sign in first) to allow the scopes asked (all, if none are named). Authorization code with PKCE S256 only; public clients, no secret.
- **Clients**: an https `client_id` is the address of its metadata document (MCP's Client ID Metadata Document), fetched from the internet only (not the herd's network), in 5 s and 10 kB at most; its answers go to its `redirect_uris`, a loopback one at any port. Any other `client_id` is an app on the person's device: its answers go to `http://127.0.0.1:<port>`. A wrong client or redirect is shown to the person; other errors go back to the app.
- **Tokens**: `/oauth/token` exchanges the code (single use, for a minute, kept in memory) with the PKCE verifier, for an `ApiToken` with the app's `client_id`, named by its metadata or the `client_id`, listed in Profile → Apps. It works until revoked (no refresh tokens); `/oauth/revoke` revokes it for whoever holds it. Both endpoints answer OAuth's way (`{ error, error_description }`) and take forms from anywhere: SvelteKit's cross-site form check is off, and `csrfHandle` ([hooks.server.ts](../src/hooks.server.ts)) does it for every other route.

## Joining

Herd settings › Joining and signing in ([registration.ts](../src/lib/server/auth/registration.ts)): **open** (anyone signs up at `/join`), **invite only** (a band's invite link, `/join?invite=<token>`, lets someone sign up; a cookie keeps it, for Google and for joining once signed in), or **closed** (only admins invite). With `signUpsPerAddress` (default 10), each address creates that many accounts per hour at most; failed tries don't count. With "New accounts confirm their email", sign-in waits for the link emailed to them (`/confirm/<token>`).

Whatever the registrations, herd admins invite people in **Admin → Users** ([herdInvites.ts](../src/lib/server/herd/herdInvites.ts)), with a herd role, for 14 days. Whoever accepts picks their display name, handle and password at `/welcome/<token>`:

- **By email**: the account gets that address, since the link only reaches its owner. If sending fails (or there's no email set up), the invitation waits in the list as not sent, to send again.
- **A link** the admin passes on: no email, since anyone could hold it. They sign in with their handle.

## Links instead of passwords

Admins give users a one-time link to set their password (`/set-password/<token>`, 7 days, [passwordLinks.ts](../src/lib/server/auth/passwordLinks.ts)), for forgotten passwords. With outgoing email (herd settings, [mail.ts](../src/lib/server/herd/mail.ts)) the links are emailed (shown to the admin if that fails), and anyone gets one at `/forgot` (which never says whether the account exists). **Test connection** in herd settings checks the outgoing email fields as typed, saved or not.

## Default admin

User `admin` (no email) is created at startup. Its password hash is `adminPasswordHash` in `config/config.json`, required: the server won't start without it (`npm run hash-password`). Changing it takes effect on restart and signs admin out everywhere. Once other herd admins exist, turn off `adminPasswordSignIn` (herd settings): the built-in admin then can't sign in (it has no other way in), its sessions end, and the hash is no longer required.

## Roles

A herd role (`admin`, `user`) and a role in each band (`owner`, `editor`, `viewer`): see [herd.md](herd.md). Herd admins add and remove users in **Admin → Users**. Profile, player preferences and tokens are the user's own.

## Permissions

Each request's `Access` ([access.ts](../src/lib/server/http/access.ts)) holds what the caller may do:

- a signed-in person: `account.read`, `account.write`, and `herd.admin` for herd admins (with two-step verification, when the herd asks admins for it);
- inside a band, its member: their role's (viewer `band.read`, `songbook.read`, `live.read`, `backline.join`; editor also `songbook.write`, `live.write`, `backline.host`; owner also `band.manage`, `members.manage`), none while the band is suspended;
- inside a band, a live guest (who typed the PIN of its live Backline): `backline.join`.

A token's are those within its scopes. Until they accept the Terms, a person may do nothing. `authorize()` is the only check: 401 for visitors, 404 inside a band the caller isn't in (it doesn't show it exists), 403 with the reason otherwise. The hook checks each route's permission (`routePermission()`: band pages `band.read`, `/admin` `herd.admin`, others `account.read`, some open to anyone); loads, actions and endpoints check finer ones. The UI hides what `can()` refuses.

Removing a user (an admin's choice, or their own) deletes their password, linked accounts, tokens (cutting off their Backline if live), memberships and invites, signs them out everywhere, and sets `removedDate`; the last owner of a band can't be removed. The row stays, anonymised as "Former member", so what they added keeps an author; inviting the same email again creates a new account.

## Linked accounts

`UserAccount` maps (`provider`, `providerAccountId`) to a `User`, many per user. Linking a provider for API access (Spotify, Apple Music, …) will also need token columns on `UserAccount`, and a callback that reads the current session: without a DB adapter, Auth.js ignores it on OAuth sign-in.
