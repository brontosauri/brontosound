import { endpoint } from '$lib/server/endpoint';
import { listMembers } from '$lib/server/members';

export const GET = endpoint('GET /bands/[band]/members', ({ access }) => listMembers(access.band));
