import { endpoint } from '$lib/server/http/endpoint';
import { removeLink } from '$lib/server/bands/venues';

export const DELETE = endpoint('DELETE /bands/[band]/venues/[venue]/links/[link]', ({ access, params }) => removeLink(access.band, params.venue, params.link));
