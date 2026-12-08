import { endpoint } from '$lib/server/http/endpoint';
import { listMyBands } from '$lib/server/users/account';

export const GET = endpoint('GET /me/bands', ({ access }) => listMyBands(access.user));
