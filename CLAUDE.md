# Brontosound

Band management web app for a herd of bands (SvelteKit 2 + Svelte 5, TypeScript, Tailwind + Flowbite, TypeORM/SQLite).

## Commands

```bash
npm run dev          # vite dev server
npm run build        # adapter-node build
npm run check        # svelte-check (type checking)
npm run lint         # eslint
npm run test:unit    # vitest
npm run test:integration  # playwright
npm run release      # standard-version: bump, changelog, tag
npm run release:dry  # preview the release
npm run init         # create config/config.json (authSecret, admin password) and data/; until then pages show how
npm run -s hash-password  # hash for adminPasswordHash in config/config.json
npm run fetch-soundfont   # download FluidR3_GM into data/soundfonts (MIDI playback)
npm run -s generate-migration <Name>  # the migration of what the entities changed
```

Docker build/run instructions: see [README.md](README.md).

## Writing (this matters)

**The user reads at most 2 lines unless they ask for more. The user doesn't remember the whole content of the chat session**: no essays, no clearly suboptimal alternatives, no useless caveats, no pointless warnings, no false alarms. If anything is critical, stop and ask. Short, focused, contextualized responses only.

**Be as concise as you can be.** Every extra word costs the reader time. Say the thing
once, then stop — no restating the task back, no summarising what the diff already shows,
no caveats nobody asked for. This applies to chat replies, commit messages, docs and this
file.

In-depth explanation goes in [docs/](docs/), not in README or chat — and short there too.

## Coding

Keep the code elegant, minimal, modular and readable. Your edits should be straightforward to understand and code review for human reviwers, minimize cognitive overload. If you need to add complex logic, factor it in components or libraries so that the abstract implementation remains clear. So no infinite blobs or obscure logic; yes: short functions, carefully named entities, reusable components with clear responsibilities.

**Every line a developer reads must matter today.** Code that is read has to be beautiful, consistent and minimal:

- **No compatibility code.** The app handles the data of its own release only: no fallbacks for what older versions wrote, no branches for one-off cases. Bringing older data up to date is a migration (database) or an upgrade step (files) ([docs/upgrades.md](docs/upgrades.md)), never code in the app.
- **One concept, one model.** A thing works the same wherever it lives: a band's files are its folder with a folder per kind, on herd storage as on WebDAV. Never branch a model for one place; fix the inconsistency instead of working around it.
- **Readable, not compressed.** Concise means no redundant code and no needless logic, not fewer characters. One idea per line: name intermediate values, write a function's steps as statements, prefer `if` to chained ternaries and `&&` tricks, and split a line that needs rereading.

## Commits & releases

Conventional Commits (`feat:`, `fix:`, `refactor:`, …) — `standard-version` builds
[CHANGELOG.md](CHANGELOG.md) from them. Release: `npm run release`, see
[docs/releasing.md](docs/releasing.md). `src/lib/version.json` is generated; never edit it.

## Architecture

- A herd of bands, see [docs/herd.md](docs/herd.md). `src/routes/@[handle]/(app)/**` — a band's UI, at `/@<handle>/…` (Dashboard: `/dashboard`); `/me` your profile and bands, `/admin` the herd's. Never save client input as is: it is parsed by zod schemas, an endpoint's in the route table, a form action's in its `formAction()` ([forms.ts](src/lib/server/http/forms.ts)); ids, authorship, band and relations are the server's.
- The API, `/api/v1` ([docs/api.md](docs/api.md)): every operation is in the route table [routes.ts](src/lib/api/routes.ts), with its permission and zod schemas; each `+server.ts` binds its handlers with `endpoint()`, and the browser calls them with `api()` ([src/lib/api](src/lib/api/index.ts)). A resource has one type, the API's, which `src/lib/server` hands endpoints and page loads alike.
- `src/lib/db/entities/*.ts` — TypeORM entities. Registered in the `entities` array in [src/lib/db/index.ts](src/lib/db/index.ts) — new entities must be added there. The schema is the migrations' in `src/lib/db/migrations/`: change an entity, then `npm run -s generate-migration <Name>` ([docs/upgrades.md](docs/upgrades.md)). DB at `data/database/database.sqlite`.
- Most entities extend `UserCreatedEntity` (id, createdBy, lastModifiedBy, creationDate).
- [src/lib/db/index.ts](src/lib/db/index.ts) — `TypeOrm.getDb()/getRepository()` singleton.
- Entities stay on the server: page loads hand the browser the API's types (plain JSON), from `src/lib/server`.
- Auth: email/password or Google SSO, and API tokens (bearer, `/api/v1` only: personal, or apps' from OAuth at `/oauth/*`), see [docs/authentication.md](docs/authentication.md). Every request gets `event.locals.access` ([access.ts](src/lib/server/http/access.ts)): who calls (`user`, or a live guest), the request's `band` when they are in it, and their `permissions`. Check with `authorize(locals.access, permission)` alone, in every load, action and endpoint: it returns the user and band the permission implies, else the 401/403/404 that says why; inside a band, scope every query to its band. The hook checks each route's own permission (`routePermission()`). The UI hides controls with `can()` ([permissions.ts](src/lib/auth/permissions.ts)).
- `data/files/` holds bands' files (herd storage), which may be mounted from elsewhere. The rest of `data/` is Brontosound's own: never expose it.
- Outgoing email, when herd admins set SMTP: [mail.ts](src/lib/server/herd/mail.ts); flows that need it fall back to links people pass on.
- Herd settings: in the database, cached by [src/lib/server/herd/herdSettings.ts](src/lib/server/herd/herdSettings.ts); never send them raw to the client — use `safeHerdSettings()`. `config/config.json`, from [config/config.template.json](config/config.template.json) (operator-only, read by [instanceConfig.ts](src/lib/server/instanceConfig.ts)) holds `authSecret` and the built-in admin's `adminPasswordHash`; `ORIGIN` and `AUTH_URL` stay env vars. Band settings are on the `Band`.
- Backline (the band's companion app for playing live) signs in with OAuth and hosts the band's live session and backs up its projects through the API (`…/backline/live`, `…/backline/backups`); members and PIN guests join it on `/@<handle>/backline/live` (a public route: it checks access itself). See [docs/backline.md](docs/backline.md); code in `src/lib/server/bands/backline/`.
- Upgrades: [src/upgrades/](src/upgrades/index.ts) runs, at startup, the database's migrations then the files' upgrade steps, which bring an older instance's data to this release ([docs/upgrades.md](docs/upgrades.md)).
- Song files (readme, chordpro) live in file storage, not the DB: `PersistedStorage` in [src/lib/server/files/storage.ts](src/lib/server/files/storage.ts), per band via `bandStorage()` ([bandStorage.ts](src/lib/server/files/bandStorage.ts)): the band's folder, in `data/files/` or on its own WebDAV, with a folder per kind of file: songs in `songsFolderOf(band)` (`Songs/`, or the one WebDAV owners name). Paths are relative to the band's folder and can't leave it; never build paths from client input without `isFolderName()` or the song-scoped helpers in [songFolder.ts](src/lib/server/files/songFolder.ts).
- Song page: folder browser, viewer (charts in every format drawn the same way, PDF…), chart editor and practice player, see [docs/songPage.md](docs/songPage.md). Charts are saved as `.bronto` (ChordPro with bars, timestamps and sections, read by Backline too): [docs/bronto.md](docs/bronto.md).
- Venue maps: the provider (OpenStreetMap, Mapbox, HERE, Google) is chosen by `mapsProvider` in herd settings, see [docs/maps.md](docs/maps.md); code in `src/lib/maps/` and `src/lib/components/maps/`.
- Legal: Terms and Privacy Policy, versioned, from CC0 templates (`src/lib/server/herd/legal/`); new accounts accept the Terms. What operators do: [docs/operating.md](docs/operating.md).
- `+page.server.ts` loads conventionally return `pageTitle` and `breadcrumb` alongside data.
- Dates in the UI go through `formatDate()` ([dates.ts](src/lib/ui/dates.ts)): the person's language, else the herd's.
- URLs are `/<id>/<slug>`, under the band's: build them with `bandAppUrl`/`buildVenueUrl`/`buildGigUrl` in [src/lib/urls.ts](src/lib/urls.ts). Pages run their API calls through `Changes` ([changes.svelte.ts](src/lib/ui/changes.svelte.ts)): one at a time, with `busy` and `error`.
- UI follows the design system in [docs/design-system/](docs/design-system/README.md): read it before building or restyling a page.

## Notes

- No `.env`: secrets live in `config/config.json`, created by `npm run init`.
- Test suites are still the create-svelte placeholders.
- Coding agents test on their own instance, never the developer's: `BRONTOSOUND_DATA_DIR=.agent/data BRONTOSOUND_CONFIG_DIR=.agent/config npm run init` (`.agent/` is gitignored), then the `agent` entry in `.claude/launch.json`; keep its test logins in `.agent/config/`.
