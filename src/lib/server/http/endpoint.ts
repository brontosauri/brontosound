import { error, json, type RequestEvent, type RequestHandler } from '@sveltejs/kit';
import type { z } from 'zod';
import { routes, type Operation, type OperationKey, type Routes } from '$lib/api/routes';
import type { Permission } from '$lib/auth/permissions';
import { authorize, type Access, type Granted } from './access';
import { parse } from './validation';

// The handler of an API operation (src/lib/api/routes.ts), in its route's +server.ts. It gets the caller and what they
// sent, parsed by the operation's schemas (400 names what's wrong), and returns the response, checked by its schema.
// A file sent is read by the handler, from the request (its size can be checked first); a file returned is a Response.

type Parsed<K extends OperationKey, Part extends string> = Routes[K] extends { [P in Part]: infer S extends z.ZodType } ? z.output<S> : undefined;

export interface Input<K extends OperationKey> {
    access: Routes[K] extends { permission: infer P extends Permission } ? Granted<P> : Access;
    params: Parsed<K, 'params'>;
    query: Parsed<K, 'query'>;
    body: Parsed<K, 'body'>;
    event: RequestEvent;
}

export type Output<K extends OperationKey> =
    Routes[K] extends { response: 'file' } ? Response : Routes[K] extends { response: infer S extends z.ZodType } ? z.input<S> : void;

/** The handler of operation `key`; it carries the key, which the route table's test checks against its route */
export function endpoint<K extends OperationKey>(key: K, handle: (input: Input<K>) => Promise<Output<K>>): RequestHandler & { operation: K } {
    const operation: Operation = routes[key];
    const handler: RequestHandler = async event => {
        const output = await handle({
            // The hook refused who lacks the permission: authorize() again only for the access it grants
            access: operation.public ? event.locals.access : authorize(event.locals.access, operation.permission),
            params: operation.params && parse(operation.params, event.params),
            query: operation.query && parse(operation.query, Object.fromEntries(event.url.searchParams)),
            body: await bodyOf(operation, event.request),
            event,
        } as Input<K>);
        if (operation.response == 'file') return output as Response;
        return operation.response ? json(operation.response.parse(output)) : new Response(null, { status: 204 });
    };
    return Object.assign(handler, { operation: key });
}

/** A file to save, as an operation returns it */
export function download(body: BodyInit, name: string): Response {
    return new Response(body, {
        headers: {
            'Content-Type': 'application/octet-stream',
            'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(name)}`,
        },
    });
}

/** The JSON body, parsed. A file comes as application/octet-stream: without a type, SvelteKit would drop it */
async function bodyOf(operation: Operation, request: Request): Promise<unknown> {
    if (operation.body != 'file') {
        if (!operation.body) return undefined;
        const body = await request.json().catch(() => error(400, 'The body must be JSON'));
        return parse(operation.body, body);
    }
    if (request.headers.get('content-type')?.split(';')[0] != 'application/octet-stream') error(415, 'Send the file as application/octet-stream');
}
