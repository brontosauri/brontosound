import { fail } from '@sveltejs/kit';
import { authorize } from '$lib/server/access';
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
        const { user } = authorize(locals.access, 'account.write');
        if (!isLinkRequest(request) || !confirmLink(request, user.id)) {
            return fail(410, { expired: true });
        }
    },
} satisfies Actions;
