import { endpoint } from '$lib/server/http/endpoint';
import { changeVenue, findVenue } from '$lib/server/bands/venues';

export const GET = endpoint('GET /bands/[band]/venues/[venue]', ({ access, params }) => findVenue(access.band, params.venue));
export const PATCH = endpoint('PATCH /bands/[band]/venues/[venue]', ({ access, params, body }) => changeVenue(access.band, params.venue, body, access.user));
