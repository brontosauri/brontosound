import { z } from 'zod';
import { authorize } from '$lib/server/access';
import { formAction } from '$lib/server/forms';
import { Handle, Id } from '$lib/schemas';
import { deleteBand, listBands, renameBandHandle, restoreBand, suspendBand } from '$lib/server/bandAdmin';
import { SuspensionReason } from '$lib/server/suspensions';
import type { Actions, PageServerLoad } from './$types';

export const load = (async ({ locals }) => {
    authorize(locals.access, 'herd.admin');
    return {
        pageTitle: "Bands",
        breadcrumb: [{ title: "Bands" }],
        bands: await listBands(),
    };
}) satisfies PageServerLoad;

const BandForm = z.object({ band: Id });

export const actions = {
    suspend: formAction('herd.admin', BandForm.extend({ reason: SuspensionReason }), ({ fields }) => suspendBand(fields.band, fields.reason)),
    restore: formAction('herd.admin', BandForm, ({ fields }) => restoreBand(fields.band)),
    rename: formAction('herd.admin', BandForm.extend({ handle: Handle }), ({ fields }) => renameBandHandle(fields.band, fields.handle)),
    delete: formAction('herd.admin', BandForm.extend({ confirmation: z.string() }), ({ fields }) =>
        deleteBand(fields.band, fields.confirmation)),
} satisfies Actions;
