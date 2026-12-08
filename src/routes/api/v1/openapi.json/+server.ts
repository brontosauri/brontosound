import { endpoint } from '$lib/server/http/endpoint';
import { openApi } from '$lib/server/http/openApi';

export const GET = endpoint('GET /openapi.json', async () => openApi());
