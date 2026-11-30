import { json } from '@sveltejs/kit';
import { breachWarning } from '$lib/server/users';
import type { RequestHandler } from './$types';

/** A new password's breach warning, if any, while it's typed (NewPasswordInput.svelte) */
export const POST: RequestHandler = async ({ request }) => {
    const { password } = await request.json().catch(() => ({}));
    return json({ warning: typeof password === 'string' && password ? await breachWarning(password) : null });
};
