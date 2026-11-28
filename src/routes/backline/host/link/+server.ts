import { error, json, type RequestHandler } from '@sveltejs/kit';
import { accountOf, claimLink, findLink, isLinkRequest, linkRequestState, newLinkRequest, requireLink } from '$lib/server/backline/links';

// Linking, from Backline (docs/backline.md). Without `request`: a new one, to open /backline/link with; it also tells
// Backline a Brontosound herd is at this address. With it: 202 until the user confirms, then the token and the account,
// once; 404 when it expired or was used
export const POST: RequestHandler = async ({ request }) => {
    const { request: linkRequest } = await request.json().catch(() => ({}));
    if (linkRequest === undefined) {
        return json({ request: newLinkRequest() }, { status: 201 });
    }
    const state = isLinkRequest(linkRequest) ? linkRequestState(linkRequest) : null;
    if (!state || state === 'linked') {
        error(404, 'No such request');
    }
    const token = await claimLink(linkRequest);
    if (!token) {
        return json({}, { status: 202 });
    }
    return json({ token, account: await accountOf((await findLink(token))!.user) });
};

// The account a token belongs to, with the bands Backline may share with
export const GET: RequestHandler = async ({ request }) => {
    return json(await accountOf((await requireLink(request)).user));
};
