import { endpoint } from '$lib/server/http/endpoint';
import { messageHost, seatInbox } from '$lib/server/bands/backline/live';

export const GET = endpoint('GET /bands/[band]/backline/live/seats/[seat]', ({ access, params, query }) => seatInbox(access, params.seat, query.after));
export const POST = endpoint('POST /bands/[band]/backline/live/seats/[seat]', ({ access, params, body }) => messageHost(access, params.seat, body.items));
