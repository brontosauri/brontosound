import { endpoint } from '$lib/server/http/endpoint';
import { findBackup, saveManifest } from '$lib/server/bands/backline/backups';

export const GET = endpoint('GET /bands/[band]/backline/backups/[project]', async ({ access, params }) =>
    findBackup(access.band, access.user, params.project));

export const PUT = endpoint('PUT /bands/[band]/backline/backups/[project]', async ({ access, params, body }) =>
    saveManifest(access.band, access.user, params.project, body));
