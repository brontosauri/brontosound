import { endpoint } from '$lib/server/endpoint';
import { openApi } from '$lib/server/openApi';

export const GET = endpoint('GET /openapi.json', async () => openApi());
