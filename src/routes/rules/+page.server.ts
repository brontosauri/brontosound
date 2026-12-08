import { herdSettings } from '$lib/server/herd/herdSettings';
import type { PageServerLoad } from './$types';

export const load = (() => ({ rules: herdSettings().rules })) satisfies PageServerLoad;
