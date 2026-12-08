import { endpoint } from '$lib/server/endpoint';
import { checkPassword } from '$lib/server/account';

export const POST = endpoint('POST /password-checks', ({ body }) => checkPassword(body));
