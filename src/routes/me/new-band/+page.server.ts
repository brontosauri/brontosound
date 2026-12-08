import { redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { bandAppUrl } from '$lib/urls';
import { BandName, Handle } from '$lib/schemas';
import { createBand } from '$lib/server/bands';
import { formAction } from '$lib/server/http/forms';
import type { Actions, PageServerLoad } from './$types';

export const load = (() => ({
    pageTitle: "Create a band",
    breadcrumb: [{ title: "Create a band" }],
})) satisfies PageServerLoad;

export const actions = {
    default: formAction('account.write', z.object({ name: BandName, handle: Handle }), async ({ access, fields }) => {
        const band = await createBand(fields, access.user);
        redirect(303, bandAppUrl(band.handle));
    }),
} satisfies Actions;
