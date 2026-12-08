import { z } from 'zod';
import { revokeSecret } from '$lib/server/auth/apiTokens';
import { oauthEndpoint } from '$lib/server/auth/oauth/endpoint';

// RFC 7009: the token's holder revokes it; an unknown one is answered the same
export const POST = oauthEndpoint(z.object({ token: z.string() }), async ({ token }) => {
    await revokeSecret(token);
    return {};
});
