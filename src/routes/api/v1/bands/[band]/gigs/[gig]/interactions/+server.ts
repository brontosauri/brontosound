import { endpoint } from '$lib/server/http/endpoint';
import { addInteraction } from '$lib/server/bands/gigs';

export const POST = endpoint('POST /bands/[band]/gigs/[gig]/interactions', ({ access, params, body }) => addInteraction(access.band, params.gig, body, access.user));
