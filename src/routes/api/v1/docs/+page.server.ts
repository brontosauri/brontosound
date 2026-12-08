import { API_ROOT } from '$lib/api';
import { openApi } from '$lib/server/http/openApi';
import { operationsOf, schemasOf, type Spec } from './spec';
import type { PageServerLoad } from './$types';

// The API, to read: its OpenAPI spec, as /api/v1/openapi.json serves it. Open to visitors, as the spec is
export const load = (({ url }) => {
    const spec = openApi() as unknown as Spec;
    return {
        pageTitle: 'Brontosound API',
        version: spec.info.version,
        root: `${url.origin}${API_ROOT}`,
        operations: operationsOf(spec),
        schemas: schemasOf(spec),
    };
}) satisfies PageServerLoad;
