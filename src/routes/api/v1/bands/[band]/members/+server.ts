import { endpoint } from '$lib/server/http/endpoint';
import { listMembers } from '$lib/server/bands/members';

export const GET = endpoint('GET /bands/[band]/members', ({ access }) => listMembers(access.band));
