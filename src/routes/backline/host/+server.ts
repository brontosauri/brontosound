import { error, json, type RequestHandler } from '@sveltejs/kit';
import { bandOf, requireLink } from '$lib/server/backline/links';
import { announce, hostFor, toClients } from '$lib/server/backline/liveSession';

// The Backline app's end of a band's live session (docs/backline.md). It signs in with the token of its link, which
// says the account, picks one of the account's bands with `band` (its id), and names itself with `instance`, so that a
// second Backline taking over is told apart from the first one reconnecting.

/** The link and the band it shares with: 403 when the account isn't in the band */
async function hostLinkOf(request: Request, url: URL) {
    const link = await requireLink(request);
    const band = await bandOf(link.user, Number(url.searchParams.get('band')));
    if (!band) {
        error(403, 'Not in this band');
    }
    return { ...link, band };
}

const instanceOf = (url: URL) => url.searchParams.get('instance') ?? '';

// Announce: become the band's live Backline, say who gets in and hand over the page browsers will show. The answer
// names the band, whose handle may have changed: browsers join at /@<handle>/backline/live
export const PUT: RequestHandler = async ({ request, url }) => {
    const { user, band, tokenHash } = await hostLinkOf(request, url);
    const body = await request.json();
    const live = announce({
        band: band.id,
        instance: instanceOf(url),
        tokenHash,
        user: user.id,
        by: user.name,
        public: body.public === true,
        pin: String(body.pin ?? ''),
        page: String(body.page ?? ''),
    });
    return json({ ...live, band: band.handle });
};

// Pull: what browsers did since message `after`. Waits until there is something
export const GET: RequestHandler = async ({ request, url }) => {
    const { band, tokenHash } = await hostLinkOf(request, url);
    const host = hostFor(band.id, instanceOf(url), tokenHash);
    return json(await host.inbox.pull(Number(url.searchParams.get('after')) || 0));
};

// Push: messages for browsers
export const POST: RequestHandler = async ({ request, url }) => {
    const { band, tokenHash } = await hostLinkOf(request, url);
    const host = hostFor(band.id, instanceOf(url), tokenHash);
    const { items } = await request.json();
    if (Array.isArray(items)) {
        toClients(host, items.filter(item => typeof item?.c === 'string' && typeof item?.m === 'string'));
    }
    return new Response(null, { status: 204 });
};
