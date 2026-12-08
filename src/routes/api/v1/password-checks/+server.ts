import { endpoint } from '$lib/server/http/endpoint';
import { checkPassword } from '$lib/server/users/account';

export const POST = endpoint('POST /password-checks', ({ body }) => checkPassword(body));
