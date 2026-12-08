import { endpoint } from '$lib/server/http/endpoint';
import { takeSeat } from '$lib/server/bands/backline/live';

export const POST = endpoint('POST /bands/[band]/backline/live/seats', ({ access }) => takeSeat(access));
