import { apiUrl } from '$lib/api';

// The browser's seat in a band's live session (src/lib/server/bands/backline/live.ts): takes it, fetches Backline's messages
// with long polls and posts ours.

export interface MailboxEvents {
    /** Seated, or seated again after being forgotten: the other side has nothing of ours */
    opened(): void;
    message(text: string): void;
    /** Not allowed in (any more). The mailbox keeps asking */
    refused(): void;
    /** All seats are taken. The mailbox keeps asking */
    full(): void;
    /** The same person took a seat in another window. The mailbox stops */
    replaced(): void;
}

export function openMailbox(band: number, on: MailboxEvents): { send(text: string): void, close(): void } {
    let seat: string | null = null;
    let after = 0;
    let open = true;
    let outbox: string[] = [];
    let posting = false;

    /** What a refusal means; throws, to ask again, unless the response is ok */
    function check(res: Response): void {
        if (res.status === 410) {
            seat = null;
        }
        if (res.status === 409) {
            open = false;
            on.replaced();
        }
        if (res.status === 401 || res.status === 403) {
            seat = null;
            on.refused();
        }
        if (res.status === 503) {
            on.full();
        }
        if (!res.ok) {
            throw new Error(res.statusText);
        }
    }

    async function takeSeat(): Promise<void> {
        const res = await fetch(apiUrl('POST /bands/[band]/backline/live/seats', { params: { band } }), { method: 'POST' });
        check(res);
        seat = (await res.json()).id;
        after = 0;
        outbox = [];
        on.opened();
    }

    async function fetchMessages(seat: string): Promise<void> {
        const url = apiUrl('GET /bands/[band]/backline/live/seats/[seat]', { params: { band, seat }, query: { after } });
        const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(35_000) });
        check(res);
        const inbox = await res.json();
        after = inbox.next;
        inbox.items.forEach(on.message);
    }

    async function pull() {
        let retryMs = 300;
        while (open) {
            try {
                if (seat) {
                    await fetchMessages(seat);
                } else {
                    await takeSeat();
                }
                retryMs = 300;
            } catch {
                await new Promise(resolve => setTimeout(resolve, retryMs));
                retryMs = Math.min(retryMs * 2, 3000);
            }
        }
    }

    // One POST at a time keeps the order. What cannot be sent now is dropped, never sent late: these are taps on
    // a live show
    async function post() {
        if (posting) {
            return;
        }
        posting = true;
        while (open && seat && outbox.length > 0) {
            await fetch(apiUrl('POST /bands/[band]/backline/live/seats/[seat]', { params: { band, seat } }), {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ items: outbox.splice(0, 64) }),
                signal: AbortSignal.timeout(3000),
            }).catch(() => {});
        }
        posting = false;
    }

    pull();
    return {
        send(text) {
            if (seat) {
                outbox.push(text);
                post();
            }
        },
        close() {
            open = false;
        },
    };
}
