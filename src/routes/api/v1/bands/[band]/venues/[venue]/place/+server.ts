import { endpoint } from '$lib/server/http/endpoint';
import { setPlace } from '$lib/server/bands/venues';

export const PUT = endpoint('PUT /bands/[band]/venues/[venue]/place', ({ access, params, body }) => setPlace(access.band, params.venue, body, access.user));
