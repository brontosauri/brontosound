# Backline

Brontosound Backline is Brontosound's companion app for playing live. Brontosound integrates with it through the API ([api.md](api.md)); the code is in `src/lib/server/bands/backline/`, `src/routes/api/v1/bands/[band]/backline/`, `src/routes/@[handle]/backline/live/` (the browsers' page) and the band's Backline section, `src/routes/@[handle]/(app)/backline/`.

`/@<handle>/backline/live` shows the Live page of [Backline](https://github.com/brontosauri/brontosound-backline), the app that plays the show, on any phone or tablet: who is there sees the song as it plays and can drive it (play, cue a song, jump to a scene). Members find it in the band's Backline section, which shows whose Backline is live, how many joined, who gets in and since when, and polls every 5 s; Join opens it in a new tab.

Brontosound does four things, and nothing else:

1. **Signs Backline in** with OAuth, as any app ([authentication.md](authentication.md#api-tokens)): a loopback `client_id`, scopes `account.read`, `band.read`, `songbook.read` and `backline.host`. The token is listed in Profile → Apps, and revoking it takes its Backline off the live session.

   Sharing, the person picks one of their bands in Backline (`GET /api/v1/me/bands`), whose id is in the path of every request. Hosting needs `backline.host`: editors and owners have it, as going live opens the band's session to guests and puts Backline's page before every member who joins; viewers join. Announcing returns the band's handle, so Backline's address and QR code follow a renamed band. Leaving the band takes their Backline off its live session.
2. **Decides who gets in**: the band's members, signed in as usual, while Backline lets them; anyone with the PIN Backline shows, while it lets them (10 attempts per address per 15 minutes), up to `backlineGuests` browsers at once per band (50 by default; members don't count). Turning either off ends those seats. Backline is told which member took a seat, and decides who may drive the show. A person has one seat, across bands, so nobody pulls two streams: joining in another window takes it, and the window that had it says so and offers to take it back.
3. **Passes messages** between Backline and the browsers ([liveSession.ts](../src/lib/server/bands/backline/liveSession.ts), its API side [live.ts](../src/lib/server/bands/backline/live.ts)). It never reads them. The page the browsers show is HTML sent by Backline, run in a sandboxed frame so it cannot touch this site's session.

4. **Keeps backups** of members' Backline projects, in `Backline/<handle>/<project>/` of the band's folder, beside its songs folder and counted in its storage ([backups.ts](../src/lib/server/bands/backline/backups.ts)). The band's Backline section lists them. Backline reads the band's songs and their files through the songs endpoints.

Once in, the page in the frame looks for a direct path to Backline (WebRTC) and uses this server as the fallback. The messages and the reasons are in Backline's `docs/reference/share.md`.

## One Backline per band

Each band has its own live session, kept in memory. The band's Backline that announced last is the live one; announcing kicks out the band's other one and its browsers. A live Backline is tied to the token it announced with (or its person's session). A Backline that stops asking for 45 s is gone; when the server restarts, Backline announces again by itself.

## Mailboxes

Both sides talk in plain HTTP requests ([mailbox.ts](../src/lib/server/bands/backline/mailbox.ts)): a `GET` waits until there is a message (25 s at most), a `POST` brings some. No WebSocket, so nothing to set up in the server or a proxy in front of it; the proxy must only let a request last 30 s.

Under `/api/v1/bands/{band}/backline/live`:

| Endpoint | For | Permission |
|---|---|---|
| `PUT` | Backline announces: `instance` (names this run), `members`, `public`, `pin`, `page` | `backline.host` |
| `GET`, `POST /host?instance=` | Backline: what browsers did (`seat`, with `joined` and `member`, `left` or `message`; 409: another Backline took over), messages to seats | `backline.host` |
| `POST /seats` | A browser takes a seat (403: Backline doesn't let members in; 503: the guest seats are taken) | `backline.join` |
| `GET`, `POST /seats/{seat}` | A browser: Backline's messages (409: its person took a seat elsewhere; 410: take one again), messages to Backline | `backline.join` |

Browsers join with their session, or the guest cookie: a token given for the band's PIN, dropped when the PIN changes. It is site-wide, as the live page and the seats both read it.

## Backups

Under `/api/v1/bands/{band}/backline/backups/{project}`, `project` the project folder's name, all with `backline.host`; each member reaches only their own:

| Endpoint | |
|---|---|
| `GET` | What the backup holds (`files`: each one's `size` and `modified`, as Backline saw it), when it was last written, and the room the band's herd storage has (null on its own storage) |
| `PUT /files/{path}` | A file, replacing it (413: too large, or no room) |
| `DELETE /files/{path}` | A file |
| `PUT` | The manifest, `{ files }`, once the files are up |

Backline compares each file with the manifest: what differs goes up, what the manifest has and the folder doesn't is deleted. Hidden files stay out: the manifest is `.backup.json` in the backup's folder.

## Backline's matching release

Backline (its own repository) drops its link code and token, and instead:

- signs in with OAuth 2.1 and PKCE, `client_id` its own name, redirect to `http://127.0.0.1:<port>`, scopes `account.read band.read songbook.read backline.host`; signs out with `/oauth/revoke`;
- reads the account and bands from `GET /api/v1/me` and `GET /api/v1/me/bands`, each band's members from `GET /api/v1/bands/{band}/members`;
- backs up with the endpoints above, and reads the band's songs and their files with `GET /api/v1/bands/{band}/songs`, `…/songs/{song}/files?folder=` and `…/songs/{song}/files/{path}`;
- calls the endpoints above, with the band's id in the path and `instance` in the announcement and the host's query, where it called `/backline/host?band=&instance=`;
- reads and sends messages as `{ seat, joined, member | left | message }` and `{ seat, message }`, where they were `{ c, join, user | leave | m }` and `{ c, m }`;
- takes a 401 as signed out, and a 403 (no `backline.host`) as not allowed to host that band.

## Settings

`backlineStunServers` in herd settings (Admin → Backline): STUN servers that tell Backline and the browsers their public addresses, for the direct path between networks. Default: `["stun:stun.l.google.com:19302"]` (Google sees the addresses, nothing else). `[]`: devices on different networks always go through this server.
