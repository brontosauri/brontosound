import { z } from 'zod';
import { API_ROOT } from '$lib/api';
import { routes, type Operation } from '$lib/api/routes';
import { SCOPES } from '$lib/api/scopes';
import versionInfo from '$lib/version.json';

// The route table in OpenAPI 3.1, for /api/v1/openapi.json. Schemas with an id (`.meta({ id })`) become components.
// Schemas are described as the API takes them (`io: 'input'`), which leaves objects open: clients ignore fields it adds.

type JsonSchema = { properties?: Record<string, unknown>, required?: string[], [keyword: string]: unknown };

export function openApi(): Record<string, unknown> {
    const components: Record<string, unknown> = {};
    const jsonSchema = (schema: z.ZodType): JsonSchema => {
        const { $defs, ...json } = z.toJSONSchema(schema, { io: 'input' });
        Object.assign(components, $defs);
        delete json.$schema; // OpenAPI 3.1's own dialect
        return json;
    };
    const parameters = (schema: z.ZodObject | undefined, location: 'path' | 'query') => {
        const { properties = {}, required = [] } = schema ? jsonSchema(schema) : {};
        return Object.entries(properties).map(([name, schema]) => ({ name, in: location, required: required.includes(name), schema }));
    };
    // Files are sent as application/octet-stream; they come back so too, or in the type the server checked (pictures)
    const content = (schema: z.ZodType | 'file', fileType: string) => {
        if (schema == 'file') return { [fileType]: {} };
        return { 'application/json': { schema: jsonSchema(schema) } };
    };

    const paths: Record<string, Record<string, unknown>> = {};
    for (const [key, operation] of Object.entries(routes) as [string, Operation][]) {
        const [method, routePath] = key.split(' ');
        const path = routePath.replace(/\[(?:\.\.\.)?(\w+)\]/g, '{$1}');
        const done = operation.response
            ? { 200: { description: 'Done', content: content(operation.response, '*/*') } }
            : { 204: { description: 'Done' } };
        paths[path] ??= {};
        paths[path][method.toLowerCase()] = {
            summary: operation.summary,
            // The permission it needs, a token's scope
            security: operation.public ? [] : [{ token: [operation.permission] }, { oauth2: [operation.permission] }],
            parameters: [...parameters(operation.params, 'path'), ...parameters(operation.query, 'query')],
            requestBody: operation.body ? { required: true, content: content(operation.body, 'application/octet-stream') } : undefined,
            responses: { ...done, default: { $ref: '#/components/responses/Error' } },
        };
    }
    const errorSchema = { type: 'object', properties: { message: { type: 'string' } }, required: ['message'] };

    const document = {
        openapi: '3.1.1',
        info: { title: 'Brontosound', version: versionInfo.version, description: 'Each operation needs the permission its `security` names, which is also the scope a token needs.' },
        servers: [{ url: API_ROOT }],
        paths,
        components: {
            schemas: components,
            securitySchemes: {
                token: { type: 'http', scheme: 'bearer', description: 'A token from Your profile → Apps. Browsers signed in here send their session instead' },
                oauth2: {
                    type: 'oauth2',
                    description: 'For apps: OAuth 2.1, public clients with PKCE (S256). Sent as a bearer token',
                    flows: { authorizationCode: { authorizationUrl: '/oauth/authorize', tokenUrl: '/oauth/token', scopes: SCOPES } },
                },
            },
            responses: {
                Error: {
                    description: 'What went wrong',
                    content: { 'application/json': { schema: errorSchema } },
                },
            },
        },
    };
    // zod refers to the components as its own `$defs`
    return JSON.parse(JSON.stringify(document).replaceAll('"#/$defs/', '"#/components/schemas/'));
}
