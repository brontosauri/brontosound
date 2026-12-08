import { endpoint } from '$lib/server/endpoint';
import { listMyBands } from '$lib/server/account';

export const GET = endpoint('GET /me/bands', ({ access }) => listMyBands(access.user));
