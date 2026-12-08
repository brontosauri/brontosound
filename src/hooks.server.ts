import { isHttpError, json, type Handle, type HandleServerError, type ServerInit } from "@sveltejs/kit";
import { randomBytes } from "node:crypto";
import { handle as authenticationHandle } from "./auth"
import { sequence } from "@sveltejs/kit/hooks";
import { accessOf, authorize, bandKeyOf, identify, isApiRoute, routePermission, type Access } from "$lib/server/access";
import { error, redirect } from "@sveltejs/kit";
import { API_ROOT } from "$lib/api";
import { isSetUp, setupPage } from "$lib/server/setup";
import { configPath } from "$lib/server/config";
import { bearerChallenge } from "$lib/server/oauth/metadata";
import { upgradeData } from "./upgrades";

export const init: ServerInit = async () => {
    if (!await isSetUp()) {
        console.warn(`${configPath} or its authSecret is missing: pages show how to set up, with npm run init`);
        return;
    }
    await upgradeData();
}

// Every request gets the setup instructions until `npm run init` has run: the first one after starts the app
export const setupHandle: Handle = async ({ event, resolve }) => await isSetUp() ? resolve(event) : setupPage();

// The API's errors are JSON, also for its unknown paths, which SvelteKit would answer with its error page
export const apiNotFoundHandle: Handle = async ({ event, resolve }) => {
    if (event.route.id === null && event.url.pathname.startsWith(`${API_ROOT}/`)) error(404, 'No such endpoint');
    return resolve(event);
};

// Who calls and what they may do, for every request (docs/authentication.md). The route's permission is checked here;
// loads, actions and endpoints check finer ones, with the same `authorize()`
export const accessHandle: Handle = async ({ event, resolve }) => {
    const access = event.locals.access = await accessOf(await identify(event), bandKeyOf(event.params));
    const permission = routePermission(event.route.id, event.request.method);
    if (permission) {
        if (!isApiRoute(event.route.id)) leadIn(access, event.url);
        authorize(access, permission);
    }
    return resolve(event);
};

// MCP clients find out how to get a token from the API's 401s (RFC 9728)
export const bearerChallengeHandle: Handle = async ({ event, resolve }) => {
    if (!event.route.id?.startsWith(`${API_ROOT}/`)) return resolve(event);
    let response: Response;
    try {
        response = await resolve(event);
    } catch (e) {
        if (!isHttpError(e, 401)) throw e;
        response = json(e.body, { status: 401 }); // refused by the hook, before the endpoint
    }
    if (response.status == 401) response.headers.set('WWW-Authenticate', bearerChallenge(event.url.origin));
    return response;
};

/** Pages send who may not use them yet where to start: visitors to sign in and back, new accounts to the Terms */
function leadIn({ user }: Access, url: URL): void {
    if (!user) redirect(303, `/signin?redirectTo=${encodeURIComponent(url.pathname + url.search)}`);
    if (user.mustAcceptTerms) redirect(303, `/accept?then=${encodeURIComponent(url.pathname + url.search)}`);
}

// Forms post from this site only (cross-site request forgery), as SvelteKit's own check, which svelte.config.js turns
// off: OAuth's token and revocation endpoints take forms from apps anywhere, and need no cookie
const FORM_TYPES = new Set(['application/x-www-form-urlencoded', 'multipart/form-data', 'text/plain']);
const FORMS_FROM_ANYWHERE = new Set(['/oauth/token', '/oauth/revoke']);

export const csrfHandle: Handle = async ({ event, resolve }) => {
    const { request, url, route } = event;
    const type = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() ?? '';
    const crossSite = request.headers.get('origin') !== url.origin;
    const posted = !['GET', 'HEAD', 'OPTIONS'].includes(request.method);
    if (posted && crossSite && FORM_TYPES.has(type) && !FORMS_FROM_ANYWHERE.has(route.id ?? '')) {
        error(403, `Cross-site ${request.method} form submissions are forbidden`);
    }
    return resolve(event);
};

// Defence in depth: pages can't be framed by other sites (clickjacking), and browsers don't guess content types.
// No CSP yet: it needs a policy per maps provider, and its own for /backline
const SECURITY_HEADERS = {
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
};

export const securityHeadersHandle: Handle = async ({ event, resolve }) => {
    const response = await resolve(event);
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
        response.headers.set(name, value);
    }
    return response;
};

// Unexpected errors: the details (paths, SQL, WebDAV URLs) stay in the server log, under an id the user can quote.
// Expected ones, thrown with `error(4xx, message)`, never get here: their message reaches the UI as is
export const handleError: HandleServerError = ({ error, status, message }) => {
    if (status < 500) {
        return { message };
    }
    const id = randomBytes(4).toString('hex');
    console.error(`Error ${id}:`, error);
    return { message: `Something went wrong (error ${id})` };
}

export const handle: Handle = sequence(securityHeadersHandle, csrfHandle, setupHandle, apiNotFoundHandle, authenticationHandle, bearerChallengeHandle, accessHandle)
