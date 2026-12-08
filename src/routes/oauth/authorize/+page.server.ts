import { redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { SCOPES } from '$lib/api/scopes';
import { authorize } from '$lib/server/http/access';
import { formAction } from '$lib/server/http/forms';
import { answerUrl, authorizationRequest, issueCode } from '$lib/server/auth/oauth/authorization';
import type { Actions, PageServerLoad } from './$types';

// An app asks for a token: the person signed in allows it, or not, and the app gets the answer at its redirect URI.
// The form posts to this page's URL, query and all: the request is read again from it
export const load = (async ({ locals, url }) => {
    authorize(locals.access, 'account.write');
    const { client, scopes } = await authorizationRequest(url.searchParams);
    return {
        pageTitle: `Allow ${client.name}?`,
        client,
        scopes: scopes.map(scope => SCOPES[scope]),
    };
}) satisfies PageServerLoad;

export const actions = {
    default: formAction('account.write', z.object({ decision: z.enum(['allow', 'deny']) }), async ({ access, fields, event }) => {
        const request = await authorizationRequest(event.url.searchParams);
        if (fields.decision == 'deny') redirect(303, answerUrl(request, { error: 'access_denied' }));
        redirect(303, answerUrl(request, { code: issueCode(access.user, request) }));
    }),
} satisfies Actions;
