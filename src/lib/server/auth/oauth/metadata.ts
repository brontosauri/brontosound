import { API_ROOT } from '$lib/api';
import { SCOPE_NAMES } from '$lib/api/scopes';

// How apps find out how to get a token, from the herd's address alone: the authorization server (RFC 8414), and the
// API as a protected resource (RFC 9728), which the API's 401s point to (`bearerChallenge`)

export function authorizationServerMetadata(origin: string) {
    return {
        issuer: origin,
        authorization_endpoint: `${origin}/oauth/authorize`,
        token_endpoint: `${origin}/oauth/token`,
        revocation_endpoint: `${origin}/oauth/revoke`,
        response_types_supported: ['code'],
        grant_types_supported: ['authorization_code'],
        code_challenge_methods_supported: ['S256'],
        token_endpoint_auth_methods_supported: ['none'],
        revocation_endpoint_auth_methods_supported: ['none'],
        client_id_metadata_document_supported: true,
        scopes_supported: SCOPE_NAMES,
        service_documentation: `${origin}${API_ROOT}/docs`,
    };
}

export function protectedResourceMetadata(origin: string) {
    return {
        resource: origin,
        authorization_servers: [origin],
        scopes_supported: SCOPE_NAMES,
        bearer_methods_supported: ['header'],
        resource_documentation: `${origin}${API_ROOT}/docs`,
    };
}

/** The `WWW-Authenticate` of the API's 401s */
export function bearerChallenge(origin: string): string {
    return `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource"`;
}
