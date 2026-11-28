import { redirect } from '@sveltejs/kit';
import { bandAppUrl } from '$lib/misc';
import type { PageServerLoad } from './$types';

// A band's pages were at /@<handle>/app/…
export const load = (({ params, url }) => {
    redirect(301, bandAppUrl(params.handle, params.rest && `/${params.rest}`) + url.search);
}) satisfies PageServerLoad;
