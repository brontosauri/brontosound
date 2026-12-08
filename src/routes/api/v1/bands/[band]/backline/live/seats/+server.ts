import { endpoint } from '$lib/server/endpoint';
import { takeSeat } from '$lib/server/backline/live';

export const POST = endpoint('POST /bands/[band]/backline/live/seats', ({ access }) => takeSeat(access));
