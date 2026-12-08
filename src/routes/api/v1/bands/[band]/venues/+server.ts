import { endpoint } from '$lib/server/http/endpoint';
import { createVenue, listVenues } from '$lib/server/bands/venues';

export const GET = endpoint('GET /bands/[band]/venues', ({ access }) => listVenues(access.band));
export const POST = endpoint('POST /bands/[band]/venues', ({ access, body }) => createVenue(access.band, body, access.user));
