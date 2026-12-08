# Public API: plan

One API at `/api/v1`, used by the Brontosound UI and third parties alike. Spec: `/api/v1/openapi.json`, browsable at `/api/v1/docs`. Bands are addressed by id: handles change.

## Status

**Why**: Backline's integration (cloud backups of its projects, reading and writing the band's song files, sharing its Stage view) had grown into endpoints scattered under `/backline/host/…`, `/@<handle>/api/…` and `/api/…`, each with its own auth checks, while third parties (Backline, mobile apps, MCP clients) need one documented API. The owner asked for a clean public API instead: one root, one permission model, no shortcuts or tech debt, refactors included.

**Done**: steps 1, 2a–2e, 3a and 3b, on `feat/public-api` (branched from `fix/band-data-root`, which `main` doesn't have yet). Nothing is left under `/api` but `/api/v1`.

**Next**: step 3c (see [Next step](#next-step-3c)), then 4, a commit each. A step too big for one session ends at a commit that works; the next session goes on from this file.

**Backline branch**: `feat/backline-share` holds the unfinished Backline work, committed as it was: backups (`backline/bandFiles.ts`, `/backline/host/backup/…`), song files for Backline (`/backline/host/files/…`, duplicating the song file endpoints), the one-time code for linking, and API levels (`backline/api.ts`, `Backline-Api` header, 426). After step 3c, rebase it onto `feat/public-api` and rebuild what it adds the API's way: backups as `…/backline/backups` endpoints with `backline.host`, song files through the songs endpoints, linking replaced by OAuth, API levels replaced by `/v1`. Drop whatever the API already covers.

## Principles

- **Uniform**: every endpoint has the same shape. Plural nouns, ids in the path, `GET` reads, `POST` creates, `PATCH` changes the fields sent, `PUT` replaces, `DELETE` removes. Every name is checked for meaning.
- **One error payload**: `{ message }`, from SvelteKit's `error()`, with the status that says what went wrong: 400 names the invalid field, then 401, 403 with the reason, 404, 405, 409, 410, 413, 415. 500 only for the unexpected (`handleError`).
- **One validation model**: zod schemas, for endpoints (`endpoint()`) and form actions (`formAction()`: permission, fields, refusals as `fail()`) alike, parsed by `parse()` (`validation.ts`): a schema's own message as it is, zod's after the field's name. Shared fields (`Id`, `Email`, `Handle`, `Checkbox`…) in `src/lib/schemas.ts`; a form's schema next to the server function it feeds (`ProfileForm`, `saveProfile`).
- **One type per resource**: the API's (`src/lib/api/*.ts`, plain JSON: dates are ISO strings), which `src/lib/server` hands endpoints and page loads alike; entities stay on the server.
- **Thin handlers**: a `+server.ts` binds each method with `endpoint(key, …)` to a function of `src/lib/server/<resource>.ts` (as `songs.ts`, `songFolder.ts`). Responses: JSON with 200, or 204 without a body. Files are `'file'` in the table and travel as `application/octet-stream`, but pictures, as the image type checked when uploaded; files to save (exports) with `download()`.
- **The caller**: `/me` is the account calling; its bands are `/me/bands`. The session's user reaches pages as `Me` (root layout), never as the entity.
- **Pictures**: users and bands keep a picture's id; the API's types give its URL (`pictureUrl()`).
- **The browser**: `api(key, { params, query, body | file })`, `apiUrl()` for links; params as values, a resource's own as one object (`SongParams`). Pages run their calls through `Changes` (`src/lib/changes.svelte.ts`): queued in order, with `busy` and `error`.
- **References**: a resource points to another by `{ id, name }` (a gig's `venue`, an interaction's `author`); what it is sent is the id.

## Building a resource

As the songs (`songbook.ts`, `songs.ts`) and gigs (`live.ts`, `venues.ts`, `gigs.ts`) are built:

1. **Schemas**: `src/lib/api/<section>.ts`: output type (`Venue`), creation (`NewVenue`, with defaults), changes (`VenueChanges`: `.partial()` of explicit fields), each with `.meta({ id })`; exported types are `z.infer`. Enums wrap the entity's TS enum (`z.enum(LiveGigStatus)`), as the codebase imports enums from `dbEntities`.
2. **Routes**: one row per operation in `routes.ts` (permission, summary, params, query, body, response).
3. **Server**: `src/lib/server/<resource>.ts`: `list…`, `find…`, `create…`, `change…`, taking the `band` first and the author (`by: User`) last; a private `findRow` (404 for another band's) and `…Of(row)` mapping entity → API type, field by field. A reference in a body that isn't the band's is a 400 naming the field.
4. **Handlers**: `src/routes/api/v1/…/+server.ts`, one line per method with `endpoint()`.
5. **Pages**: loads call the server module and return API types; components take API types; changes go through `api()` inside `changes.run()`. Form actions of the resource go: the page calls the API.
6. **Delete** what it replaces, and its references in docs, CLAUDE.md and `access.ts` (`OPEN_ROUTES`, `routePermission`).

Checks: `npm run check`, `npm run lint`, `npm run test:unit -- --run` (the route table test fails when table and `+server.ts` files differ). Then the pages and the API on the agent instance (`agent` in `.claude/launch.json`; `fetch('/api/v1/…')` from the page works with the session cookie).

**Data**: the schema follows the entities (`synchronize`), so renaming a column drops it: rename the property and keep the column with `@Column({ name: 'oldName' })`. Enum columns carry a `CHECK`: a value leaves the TS enum only after an upgrade step converted its rows and every instance ran it (until then the column's `enum:` lists it, as `LiveVenueLink.source` does with `GOOGLE_MAPS`).

## Endpoints

Paths below are relative to `/api/v1`; `…` is `/bands/{band}`. `public`: no sign-in, no permission checked.

| Endpoint | Permission | Replaces |
|---|---|---|
| `GET /me` (id, name, handle, avatar, herd role, locale, soundfont) | `account.read` | `GET /backline/host/link` |
| `PATCH /me` (soundfont) | `account.write` | `POST /api/soundfont` |
| `GET /me/bands` (id, handle, name, logo, role) | `account.read` | bands in `GET /backline/host/link` |
| `GET /me/export` | `account.read` | `GET /me/data` |
| `GET …/members` (by user id) | `band.read` | new |
| `GET …/export` | `band.manage` | `GET /@h/settings/export` |
| `GET …/songs` | `songbook.read` | `GET /backline/host/files` |
| `POST …/songs` | `songbook.write` | `POST /@h/api/song` |
| `GET …/songs/{song}` | `songbook.read` | new |
| `PATCH`, `DELETE …/songs/{song}` | `songbook.write` | same on `/@h/api/song/[songId]` |
| `PUT …/songs/{song}/folder` | `songbook.write` | `POST /@h/api/song` with an id (Re-create folder) |
| `PUT …/songs/{song}/tags` | `songbook.write` | `POST /@h/api/song/[songId]/tags` |
| `PUT …/songs/{song}/pins` | `songbook.write` | `POST /@h/api/song/[songId]/pins` |
| `GET …/songs/{song}/files?folder=` | `songbook.read` | `GET /@h/api/song/[songId]/folder`, `GET /backline/host/files?song=` |
| `GET …/songs/{song}/files/{path}` | `songbook.read` | `GET /@h/api/song/[songId]/file`, `GET /backline/host/files/file` |
| `POST`, `PUT`, `DELETE …/songs/{song}/files/{path}` | `songbook.write` | same on `/@h/api/song/[songId]/file` |
| `POST …/songs/sync` | `songbook.read` | `POST /@h/api/storage/songsFolder` |
| `GET`, `POST …/venues`; `GET`, `PATCH …/venues/{venue}` | `live.read` / `live.write` | `POST /@h/api/live/venue` (GETs new) |
| `PUT …/venues/{venue}/place` | `live.write` | location and links in `POST /@h/api/live/venue` |
| `DELETE …/venues/{venue}/links/{link}` | `live.write` | links in `POST /@h/api/live/venue` |
| `GET …/gigs?venue=`, `POST …/gigs`; `GET`, `PATCH …/gigs/{gig}` | `live.read` / `live.write` | `POST /@h/api/live/gig`, the venue page's `saveNewGig` action (GETs new) |
| `POST …/gigs/{gig}/interactions` | `live.write` | the gig page's `saveNewInteraction` action |
| `GET`, `PUT …/backline/backups/{project}` | `backline.host` | `GET`, `PUT /backline/host/backup` |
| `PUT`, `DELETE …/backline/backups/{project}/files/{path}` | `backline.host` | `PUT`, `DELETE /backline/host/backup/file` |
| `PUT …/backline/live` (announce) | `backline.host` | `PUT /backline/host` |
| `GET`, `POST …/backline/live/host` (messages) | `backline.host` | `GET`, `POST /backline/host` |
| `POST …/backline/live/seats` (take a seat) | `backline.join` | `GET /@h/backline/live/client` |
| `GET`, `POST …/backline/live/seats/{seat}` (messages) | `backline.join` | `GET`, `POST /@h/backline/live/client?id=` |
| `GET /soundfonts/{soundfont}/{file}` | `account.read` | `GET /api/soundfont/[folder]/[file]` |
| `GET /pictures/{id}` | `public` | `GET /pictures/[id]` |
| `POST /password-checks` | `public` | `POST /api/password-check` |

These stay out of the API, as form actions: signing up and in, profile, tokens, band settings, members, admin. Page loads call `src/lib/server` directly.

## Authentication

| Method | Used by | Credential | Ceiling |
|---|---|---|---|
| Session | Brontosound UI | Auth.js cookie | every permission |
| OAuth token | Backline, mobile apps, MCP clients | `Authorization: Bearer`, from OAuth 2.1 code + PKCE | scopes granted on the consent page |
| Personal token | scripts | `Authorization: Bearer`, created in Profile → Apps | scopes picked when created |
| Live guest | browsers with Backline's PIN | guest cookie | `backline.join` on its band |

- OAuth and personal tokens are one entity, `ApiToken` (user, client, scopes, token hash, last used), listed and revoked in Profile → Apps. Scope names are permission names.
- OAuth: `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource` (the API's 401s point to it), `/oauth/authorize` (consent page), `/oauth/token`, `/oauth/revoke`. Public clients only (PKCE S256, no secret). Redirects go to loopback (`http://127.0.0.1:<port>`: Backline, local MCP clients) or, when `client_id` is an https URL, to the `redirect_uris` its JSON lists (mobile apps, hosted MCP clients: MCP's Client ID Metadata Documents). Details: [authentication.md](authentication.md).

## Permissions: one model, one check

```ts
// src/lib/permissions.ts
export type HerdPermission = 'account.read' | 'account.write' | 'herd.admin';
export type MemberPermission = 'band.read' | 'band.manage' | 'members.manage' | 'songbook.read' | 'songbook.write' | 'live.read' | 'live.write' | 'backline.host';
export type GuestPermission = 'backline.join';

// src/lib/server/access.ts
export interface Access {
    user: User | null;                   // null: a live guest
    band: Band | null;                   // the request's band, when the caller is in it
    membership: Membership | null;
    permissions: ReadonlySet<Permission>; // (herd role's ∪ band role's) ∩ ceiling
}
// The user and band the permission implies, else 401, 404 (not in the band) or 403 with the reason
export function authorize(access: Access, permission: Permission): PersonAccess | MemberAccess | GuestAccess;
```

Every request, in `hooks.server.ts`:

1. `identify(event)`: the method above that matches (a bearer header wins over cookies) → user or guest band, and ceiling.
2. `accessOf(identity, band)`: the band from `[band]` (id) or `[handle]` (pages); loads the membership once → `locals.access`.
3. On `/api/v1`: `authorize(locals.access, routes[route.id][method].permission)`, unless the entry says `public: true` instead of a permission. A method missing from the table is refused.

Page loads and form actions call the same `authorize(locals.access, …)`; the UI hides controls with `can(access, …)`.

The table, `src/lib/api/routes.ts`, gives each endpoint its permission, summary and zod schemas (params, query, body, response). From it:

- the hook authorizes;
- `endpoint(key, handler)` hands the handler its input, parsed and typed;
- `/api/v1/openapi.json` is generated (`z.toJSONSchema`);
- `api(key, …)` is the UI's typed client;
- a unit test fails when a `+server.ts` under `api/v1` exports a method the table lacks.

## Refactors

| Goes | Replaced by |
|---|---|
| `BrontoSession`, `locals.brontoSession`, `requirePermission`, `requireBandPermission`, `isPublicRoute`, `isApiRoute`, `isBandRoute` | `Access`, `authorize`, the route table |
| `requireLink`, `requireBandLink`, link requests, `/backline/link`, `/backline/host/link`, `BacklineLink` | `ApiToken`, OAuth |
| `backline/api.ts` (API levels, 426) | the `/v1` in the path |
| `mayEnter` in the live client endpoint | the live guest identity |
| `input.ts`, `liveInput.ts` (done) | zod schemas |
| `instanceToPlain`, `class-transformer`, `BandSummary` (done) | `Me`, `MyBand` |
| `bandApi()`, `bandApiUrl`, `saveEntityViaApi()`, `fetchApi()` (done) | `api()` |
| song readers in `backline/bandFiles.ts` | the song file endpoints; `bandFiles.ts` keeps backups only, as `backups.ts` |
| `@[handle]/api/**`, `/api/**`, `settings/export`, `me/data`, `pictures/[id]` (done); `/backline/host/**`, `@[handle]/backline/live/client` | `/api/v1/**` |

Upgrade step: drop the `backline_link` table; Backlines link again.

## Next step: 3c

Backline signs in with OAuth (a loopback `client_id`, as 3b built) and calls `/api/v1`: its routes (`/backline/host/**`, `@[handle]/backline/live/client`) become the `…/backline/…` endpoints of [Endpoints](#endpoints), `backline.host` and `backline.join` become scopes, and `BacklineLink`, the link code, `requireLink`/`requireBandLink` and Profile's Backline card go, with an upgrade step dropping `backline_link`.

## Known debts

Not in any step yet; each is small:

- `LiveVenueLink`: `hidden`, `customLabel` and `note` are never set; `LiveVenueLinkSource.README` is never written. `Contact` and `LiveGigInteraction.bandUser`/`venueContact` are unused. Dropping a column or value needs the care above.
- A gig's date is set to its creation and can't be edited in the UI.
- The live pages keep their old markup (Flowbite tables, inline styles): restyle them to `docs/design-system/` when touched for features.
- `GET /signout` is a 500: the route has a sign-out action only.
- No CORS anywhere: browser apps on other sites can't call `/oauth/token` or the API yet.

## Steps

Each step is one commit on `feat/public-api`, and the app works after each. Backline's pending work (backups, band files) is on `feat/backline-share`: once step 3c lands, it is rebased and its endpoints are built the API's way.

1. **Access** (done): `Permission`, `identify` (session, live guest), `accessOf`, `authorize`; every old check replaced. No URL changes.
2. **API v1**, a commit per part:
    - a. (done) zod, route table, `endpoint()`, `api()`, hook enforcement, coverage test, spec; the songs.
    - b. (done) Song files; `findStoredSong`, `StoredSong`, `SongPins` deleted.
    - c. (done) Venues and gigs, the live pages' form actions too; `liveInput.ts`, `bandApi`, `fetchApi`, `saveEntityViaApi` deleted.
    - d. (done) `/me`, `/me/bands`, members, soundfonts, pictures (stored by id: upgrade step), password checks, exports (built from the API's types); the session user as `Me`; `class-transformer` dropped.
    - e. (done) Every form action on `formAction()` and zod; `input.ts` deleted. The docs page, `/api/v1/docs`, drawn from the spec.
3. **Tokens and OAuth**, a commit per part:
    - a. (done) `ApiToken`, bearer identity (API only; scopes cap permissions, `Access.scopes`), personal tokens in Profile → Apps, the spec's `token` scheme (each operation's `security` names its permission).
    - b. (done) OAuth: `/.well-known/*`, `/oauth/*`, the consent page; the API's 401s name the resource metadata; the spec's `oauth2` scheme. Cross-site form checks moved to `csrfHandle`.
    - c. Backline's routes move to `/api/v1` (`backline.host`, `backline.join` become scopes); link code, `BacklineLink`, Profile's Backline card deleted; upgrade step. Backline's matching release ships with it.
4. **Docs**: `docs/api.md` replaces this plan; update `authentication.md`, `backline.md`, `CLAUDE.md`.
