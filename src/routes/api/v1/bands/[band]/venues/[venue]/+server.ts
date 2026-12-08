import { endpoint } from '$lib/server/endpoint';
import { changeVenue, findVenue } from '$lib/server/venues';

export const GET = endpoint('GET /bands/[band]/venues/[venue]', ({ access, params }) => findVenue(access.band, params.venue));
export const PATCH = endpoint('PATCH /bands/[band]/venues/[venue]', ({ access, params, body }) => changeVenue(access.band, params.venue, body, access.user));
