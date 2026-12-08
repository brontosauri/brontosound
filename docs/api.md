# API

One API at `/api/v1`, used by the Brontosound UI and third parties alike (Backline, mobile apps, MCP clients, scripts). Every operation is a row of the route table, [routes.ts](../src/lib/api/routes.ts), with its permission and zod schemas; from it come the spec, `/api/v1/openapi.json`, and the docs page, `/api/v1/docs`. Bands are addressed by id: handles change.

What stays out of the API, as form actions: signing up and in, profile, tokens, band settings, members, admin. Page loads call `src/lib/server` directly.

## Principles

- **Uniform**: every endpoint has the same shape. Plural nouns, ids in the path, `GET` reads, `POST` creates, `PATCH` changes the fields sent, `PUT` replaces, `DELETE` removes. Every name is checked for meaning.
- **One error payload**: `{ message }`, from SvelteKit's `error()`, with the status that says what went wrong: 400 names the invalid field, then 401, 403 with the reason, 404, 405, 409, 410, 413, 415. 500 only for the unexpected (`handleError`). OAuth's endpoints answer as OAuth has it (`{ error, error_description }`).
- **One validation model**: zod schemas, for endpoints (`endpoint()`) and form actions (`formAction()`: permission, fields, refusals as `fail()`) alike, parsed by `parse()` ([validation.ts](../src/lib/server/validation.ts)): a schema's own message as it is, zod's after the field's name. Shared fields (`Id`, `Email`, `Handle`, `Checkbox`…) in [schemas.ts](../src/lib/schemas.ts); a form's schema next to the server function it feeds (`ProfileForm`, `saveProfile`).
- **One type per resource**: the API's (`src/lib/api/*.ts`, plain JSON: dates are ISO strings), which `src/lib/server` hands endpoints and page loads alike; entities stay on the server.
- **Thin handlers**: a `+server.ts` binds each method with `endpoint(key, …)` to a function of `src/lib/server/<resource>.ts`. Responses: JSON with 200, or 204 without a body. Files are `'file'` in the table and travel as `application/octet-stream`, but pictures, as the image type checked when uploaded; files to save (exports) with `download()`.
- **The caller**: `/me` is the account calling; its bands are `/me/bands`. The session's user reaches pages as `Me` (root layout), never as the entity.
- **Pictures**: users and bands keep a picture's id; the API's types give its URL (`pictureUrl()`).
- **The browser**: `api(key, { params, query, body | file })`, `apiUrl()` for links; params as values, a resource's own as one object (`SongParams`). Pages run their calls through `Changes` ([changes.svelte.ts](../src/lib/changes.svelte.ts)): queued in order, with `busy` and `error`.
- **References**: a resource points to another by `{ id, name }` (a gig's `venue`, an interaction's `author`); what it is sent is the id.

## Who calls

| Method | Used by | Credential | Ceiling |
|---|---|---|---|
| Session | Brontosound UI | Auth.js cookie | every permission |
| OAuth token | Backline, mobile apps, MCP clients | `Authorization: Bearer`, from OAuth 2.1 code + PKCE | scopes granted on the consent page |
| Personal token | scripts | `Authorization: Bearer`, made in Profile → Apps | scopes picked when made |
| Live guest | browsers with Backline's PIN | guest cookie | `backline.join` on its band |

Tokens are `ApiToken`s, whose scopes are the permissions the API's operations need ([scopes.ts](../src/lib/api/scopes.ts)); they work on `/api/v1` only. How each is checked: [authentication.md](authentication.md#api-tokens).

Every request, in `hooks.server.ts`: `identify()` finds the caller (a bearer header wins over cookies), `accessOf()` the band of `[band]` and their membership, giving `locals.access` ([access.ts](../src/lib/server/access.ts)): their permissions, from their herd role and band role, within a token's scopes. On `/api/v1`, the hook then checks the operation's permission with `authorize()`; a method missing from the table is a 405. Loads, actions and handlers call the same `authorize()`, which returns the user and band the permission implies; the UI hides controls with `can()`.

## Building a resource

As the songs (`songbook.ts`, `songs.ts`) and gigs (`live.ts`, `venues.ts`, `gigs.ts`) are built:

1. **Schemas**: `src/lib/api/<section>.ts`: output type (`Venue`), creation (`NewVenue`, with defaults), changes (`VenueChanges`: `.partial()` of explicit fields), each with `.meta({ id })`; exported types are `z.infer`. Enums wrap the entity's TS enum (`z.enum(LiveGigStatus)`), as the codebase imports enums from `dbEntities`.
2. **Routes**: one row per operation in `routes.ts` (permission, summary, params, query, body, response). A new permission an operation needs becomes a scope: give it its words in `SCOPES`.
3. **Server**: `src/lib/server/<resource>.ts`: `list…`, `find…`, `create…`, `change…`, taking the `band` first and the author (`by: User`) last; a private `findRow` (404 for another band's) and `…Of(row)` mapping entity → API type, field by field. A reference in a body that isn't the band's is a 400 naming the field.
4. **Handlers**: `src/routes/api/v1/…/+server.ts`, one line per method with `endpoint()`.
5. **Pages**: loads call the server module and return API types; components take API types; changes go through `api()` inside `changes.run()`. Form actions of the resource go: the page calls the API.
6. **Delete** what it replaces, and its references in docs, CLAUDE.md and `access.ts` (`OPEN_ROUTES`, `routePermission`).

Checks: `npm run check`, `npm run lint`, `npm run test:unit -- --run` (the route table test fails when table and `+server.ts` files differ). Then the pages and the API on the agent instance (`agent` in `.claude/launch.json`; `fetch('/api/v1/…')` from the page works with the session cookie, or a token from Profile → Apps).

**Data**: the schema follows the entities (`synchronize`), so renaming a column drops it: rename the property and keep the column with `@Column({ name: 'oldName' })`. Enum columns carry a `CHECK`: a value leaves the TS enum only after an upgrade step converted its rows and every instance ran it (until then the column's `enum:` lists it, as `LiveVenueLink.source` does with `GOOGLE_MAPS`).

## Not done yet

- **Backline's backups**: `feat/backline-share` holds the unfinished Backline work as it was: backups (`backline/bandFiles.ts`, `/backline/host/backup/…`), song files for Backline (`/backline/host/files/…`), a one-time link code and API levels (`backline/api.ts`). Rebase it onto the API and keep only the backups, as `GET`, `PUT …/backline/backups/{project}` and `PUT`, `DELETE …/backline/backups/{project}/files/{path}` with `backline.host` (`bandFiles.ts` becoming `backups.ts`); the songs endpoints, OAuth and `/v1` cover the rest.
- **CORS**: none, so browser apps on other sites can't call `/oauth/token` or the API yet.
- `LiveVenueLink`: `hidden`, `customLabel` and `note` are never set; `LiveVenueLinkSource.README` is never written. `Contact` and `LiveGigInteraction.bandUser`/`venueContact` are unused. Dropping a column or value needs the care above.
- A gig's date is set to its creation and can't be edited in the UI.
- The live pages keep their old markup (Flowbite tables, inline styles): restyle them to [the design system](design-system/README.md) when touched for features.
- `GET /signout` is a 500: the route has a sign-out action only.
