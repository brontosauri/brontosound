import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { fetchPublicJson } from '../../http/publicAddress';

// The apps that ask for tokens (docs/authentication.md): public clients, with no secret. An https client id is the
// address of its metadata document (MCP's Client ID Metadata Document), whose `redirect_uris` are where its answers
// go; any other client id gets them on the loopback address of the person's device, where only an app of theirs listens

export interface Client {
    id: string;
    name: string;
    site: string | null; // the host of its metadata document, which vouches for the name; null for an app on the device
}

const LOOPBACK = '127.0.0.1';
const DOCUMENT_LIMITS = { timeoutMs: 5_000, maxBytes: 10_000 };

const ClientDocument = z.object({
    client_id: z.string(),
    client_name: z.string().trim().min(1).max(100).optional(),
    redirect_uris: z.array(z.string()).min(1),
});

/** The app, if `redirectUri` is one of its own; else a 400, shown to the person: the app can't be told, where to is in doubt */
export async function findClient(clientId: string, redirectUri: string): Promise<Client> {
    if (!clientId.startsWith('https://')) {
        if (!isLoopback(redirectUri)) error(400, `The app's redirect_uri must be on http://${LOOPBACK}`);
        return { id: clientId, name: clientId, site: null };
    }
    const document = await clientDocument(clientId);
    if (!document.redirect_uris.some(registered => sameRedirect(registered, redirectUri))) {
        error(400, "The redirect_uri isn't among the app's own");
    }
    const site = new URL(clientId).host;
    return { id: clientId, name: document.client_name ?? site, site };
}

/** An app on the person's device: http on the loopback address, at any port */
export function isLoopback(uri: string): boolean {
    if (!URL.canParse(uri)) return false;
    const url = new URL(uri);
    return url.protocol == 'http:' && url.hostname == LOOPBACK && !url.username && !url.password && !url.hash;
}

/** As registered, but for a loopback address's port, which apps pick when they start listening (RFC 8252) */
export function sameRedirect(registered: string, requested: string): boolean {
    if (registered == requested) return true;
    if (!isLoopback(registered) || !isLoopback(requested)) return false;
    const [a, b] = [new URL(registered), new URL(requested)];
    a.port = b.port = '';
    return a.href == b.href;
}

/** An https client id is a URL as written (no dot segments, no fragment, no credentials) with a path */
export function isClientIdUrl(clientId: string): boolean {
    if (!URL.canParse(clientId)) return false;
    const url = new URL(clientId);
    return url.protocol == 'https:' && url.href == clientId && url.pathname != '/' && !url.hash && !url.username && !url.password;
}

async function clientDocument(clientId: string): Promise<z.infer<typeof ClientDocument>> {
    if (!isClientIdUrl(clientId)) error(400, "The app's client_id isn't a valid metadata document address");
    const json = await fetchPublicJson(new URL(clientId), DOCUMENT_LIMITS)
        .catch((problem: Error) => error(400, `The app's metadata document can't be read: ${problem.message}`));
    const document = ClientDocument.safeParse(json);
    if (!document.success) error(400, "The app's metadata document lacks redirect_uris");
    if (document.data.client_id != clientId) error(400, "The app's metadata document is another app's");
    return document.data;
}
