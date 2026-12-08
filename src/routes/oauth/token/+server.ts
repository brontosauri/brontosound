import { exchangeCode, TokenRequest } from '$lib/server/auth/oauth/authorization';
import { oauthEndpoint } from '$lib/server/auth/oauth/endpoint';

export const POST = oauthEndpoint(TokenRequest, exchangeCode);
