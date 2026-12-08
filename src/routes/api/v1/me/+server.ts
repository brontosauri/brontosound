import { endpoint } from '$lib/server/http/endpoint';
import { changeMe, meOf } from '$lib/server/users/account';

export const GET = endpoint('GET /me', async ({ access }) => meOf(access.user));
export const PATCH = endpoint('PATCH /me', ({ access, body }) => changeMe(access.user, body));
