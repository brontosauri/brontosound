import { authorize } from '$lib/server/http/access';
import type { LayoutServerLoad } from './$types';

export const load = (({ locals }) => {
    authorize(locals.access, 'herd.admin');
}) satisfies LayoutServerLoad;
