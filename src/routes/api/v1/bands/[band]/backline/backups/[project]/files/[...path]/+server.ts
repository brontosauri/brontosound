import { endpoint } from '$lib/server/http/endpoint';
import { deleteBackupFile, writeBackupFile } from '$lib/server/bands/backline/backups';
import { uploadedFile } from '$lib/server/herd/quotas';

export const PUT = endpoint('PUT /bands/[band]/backline/backups/[project]/files/[...path]', async ({ access, params, event }) =>
    writeBackupFile(access.band, access.user, params.project, params.path, await uploadedFile(access.band, event.request)));

export const DELETE = endpoint('DELETE /bands/[band]/backline/backups/[project]/files/[...path]', async ({ access, params }) =>
    deleteBackupFile(access.band, access.user, params.project, params.path));
