import { endpoint } from '$lib/server/endpoint';
import { goLive } from '$lib/server/backline/live';

export const PUT = endpoint('PUT /bands/[band]/backline/live', async ({ access, body }) => goLive(access, body));
