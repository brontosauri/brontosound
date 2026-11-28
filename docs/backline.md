# Backline

Brontosound Backline is Brontosound's companion app for playing live. Brontosound integrates with it; the code is in `src/lib/server/backline/`, `src/routes/backline/` (Backline's side), `src/routes/@[handle]/backline/live/` (the browsers') and the band's Backline section, `src/routes/@[handle]/(app)/backline/`.

`/@<handle>/backline/live` shows the Live page of [Backline](https://github.com/brontosauri/brontosound-backline), the app that plays the show, on any phone or tablet: who is there sees the song as it plays and can drive it (play, cue a song, jump to a scene). Members find it in the band's Backline section, which shows who linked the live Backline, how many joined, who gets in and since when, and polls every 5 s; Join opens it in a new tab.

Brontosound does three things, and nothing else:

1. **Links** Backline to a user's account. In Backline the user enters the herd's address; Backline asks `POST /backline/host/link` for a request (no answer: no herd there), opens `/backline/link?request=<id>` in the browser, the signed-in user confirms (the page and Backline show the same code), and Backline fetches its token and the account (name, handle, bands) from the same endpoint, once, within 10 minutes. The page says "linked" only once Backline has fetched the token. `GET /backline/host/link` with the token gives the account again. Only the token's hash is stored ([links.ts](../src/lib/server/backline/links.ts)). Profile → Backline lists the links and unlinks them.

   Sharing, the user picks one of their bands in Backline, which sends its id with every request to `/backline/host`. Announcing returns the band's handle, so Backline's address and QR code follow a renamed band. Leaving the band takes their Backline off its live session.
2. **Decides who gets in**: the band's members, signed in as usual; or, when Backline shares publicly, anyone with the PIN Backline shows (10 attempts per address per 15 minutes), up to `backlineGuests` browsers at once per band (50 by default; members don't count). A person has one seat, across bands, so nobody pulls two streams: joining in another window takes it, and the window that had it says so and offers to take it back.
3. **Passes messages** between Backline and the browsers ([liveSession.ts](../src/lib/server/backline/liveSession.ts)). It never reads them. The page the browsers show is HTML sent by Backline, run in a sandboxed frame so it cannot touch this site's session.

Once in, the page in the frame looks for a direct path to Backline (WebRTC) and uses this server as the fallback. The messages and the reasons are in Backline's `docs/reference/share.md`.

## One Backline per band

Each band has its own live session, kept in memory. The band's Backline that announced last is the live one; announcing kicks out the band's other one and its browsers. A Backline that stops asking for 45 s is gone; when the server restarts, Backline announces again by itself.

## Mailboxes

Both sides talk in plain HTTP requests ([mailbox.ts](../src/lib/server/backline/mailbox.ts)): a `GET` waits until there is a message (25 s at most), a `POST` brings some. No WebSocket, so nothing to set up in the server or a proxy in front of it; the proxy must only let a request last 30 s.

| Route | For | Signs in with |
|---|---|---|
| `/backline/host` | Backline: `PUT` announce, `GET` messages from browsers, `POST` messages to them | `Authorization: Bearer <token>`, which says the account; `band=<id>`, one of its bands |
| `/@<handle>/backline/live/client` | A browser: `GET` take a seat or fetch messages (409: its person took a seat elsewhere), `POST` messages to Backline | session, or the guest cookie (a token given for the band's PIN, dropped when the PIN changes) |

## Settings

`backlineStunServers` in herd settings (Admin → Backline): STUN servers that tell Backline and the browsers their public addresses, for the direct path between networks. Default: `["stun:stun.l.google.com:19302"]` (Google sees the addresses, nothing else). `[]`: devices on different networks always go through this server.
