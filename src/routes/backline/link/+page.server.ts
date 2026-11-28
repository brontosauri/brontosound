import { error, fail } from '@sveltejs/kit';
import { confirmLink, isLinkRequest, linkRequestState } from '$lib/server/backline/links';
import type { Actions, PageServerLoad } from './$types';

// Backline opens this page to be linked to whoever is signed in (docs/backline.md)
export const load = (async ({ url, depends }) => {
    depends('backline:link'); // asked again while waiting for Backline
    const request = url.searchParams.get('request');
    return {
        state: isLinkRequest(request) ? linkRequestState(request) ?? 'expired' : 'expired',
        // Backline shows the same code: it tells the user this request is their own Backline's
        code: request && `${request.slice(0, 3)}-${request.slice(3, 6)}`.toUpperCase(),
    };
}) satisfies PageServerLoad;

export const actions = {
    default: async ({ url, locals }) => {
        const request = url.searchParams.get('request');
        if (!locals.brontoSession) {
            error(403, 'Sign in first');
        }
        if (!isLinkRequest(request) || !confirmLink(request, locals.brontoSession.user.id)) {
            return fail(410, { expired: true });
        }
    },
} satisfies Actions;
