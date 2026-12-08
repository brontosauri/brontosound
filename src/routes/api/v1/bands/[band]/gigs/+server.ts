import { endpoint } from '$lib/server/http/endpoint';
import { createGig, listGigs } from '$lib/server/bands/gigs';

export const GET = endpoint('GET /bands/[band]/gigs', ({ access, query }) => listGigs(access.band, query));
export const POST = endpoint('POST /bands/[band]/gigs', ({ access, body }) => createGig(access.band, body, access.user));
