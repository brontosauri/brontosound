import { instanceConfig } from '$lib/server/instanceConfig';
import { authorize } from '$lib/server/http/access';
import { safeHerdSettings } from '$lib/server/herd/herdSettings';
import { authSecretWarning } from '$lib/server/auth/authSecret';
import { hasExternalStorage } from '$lib/server/files/bandStorage';
import { listMyBands, myBandOf } from '$lib/server/users/account';
import { liveBackline } from '$lib/server/bands/backline/liveSession';
import { can } from '$lib/auth/permissions';
import type { LayoutServerLoad } from './$types';

export const load = (async ({ locals, params, depends }) => {
    const access = authorize(locals.access, 'band.read');
    void params.handle; // read, so that this load reruns per band, with its permissions
    depends('backline:live'); // the Backline page asks again every few seconds
    return {
        band: myBandOf(access.membership),
        bands: await listMyBands(access.user), // to switch to
        permissions: access.permissions,
        externalStorage: hasExternalStorage(access.band), // so the pages offer to sync it
        backlineLive: !!liveBackline(access.band.id),
        safeHerdSettings: safeHerdSettings(),
        // Configuration problems, for the admins who can fix them
        configWarnings: can(access, 'herd.admin') ? [authSecretWarning(instanceConfig().authSecret)].filter(Boolean) : [],
    };
}) satisfies LayoutServerLoad;
