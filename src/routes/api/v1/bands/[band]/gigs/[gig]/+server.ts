import { endpoint } from '$lib/server/http/endpoint';
import { changeGig, findGig } from '$lib/server/bands/gigs';

export const GET = endpoint('GET /bands/[band]/gigs/[gig]', ({ access, params }) => findGig(access.band, params.gig));
export const PATCH = endpoint('PATCH /bands/[band]/gigs/[gig]', ({ access, params, body }) => changeGig(access.band, params.gig, body, access.user));
