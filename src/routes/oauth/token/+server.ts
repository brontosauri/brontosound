import { exchangeCode, TokenRequest } from '$lib/server/oauth/authorization';
import { oauthEndpoint } from '$lib/server/oauth/endpoint';

export const POST = oauthEndpoint(TokenRequest, exchangeCode);
