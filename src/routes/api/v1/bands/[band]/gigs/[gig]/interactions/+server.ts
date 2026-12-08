import { endpoint } from '$lib/server/endpoint';
import { addInteraction } from '$lib/server/gigs';

export const POST = endpoint('POST /bands/[band]/gigs/[gig]/interactions', ({ access, params, body }) => addInteraction(access.band, params.gig, body, access.user));
