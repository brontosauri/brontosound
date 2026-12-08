import { endpoint } from '$lib/server/http/endpoint';
import { hostInbox, messageSeats } from '$lib/server/bands/backline/live';

export const GET = endpoint('GET /bands/[band]/backline/live/host', ({ access, query }) => hostInbox(access, query.instance, query.after));
export const POST = endpoint('POST /bands/[band]/backline/live/host', ({ access, query, body }) => messageSeats(access, query.instance, body.items));
