import { endpoint } from '$lib/server/http/endpoint';
import { goLive } from '$lib/server/bands/backline/live';

export const PUT = endpoint('PUT /bands/[band]/backline/live', async ({ access, body }) => goLive(access, body));
