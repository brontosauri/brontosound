import { authorize } from '$lib/server/http/access';
import { formAction } from '$lib/server/http/forms';
import { herdSettings } from '$lib/server/herd/herdSettings';
import { DefaultsForm, listOverrides, OverrideForm, OverrideKey, removeOverride, saveDefaults, setOverride } from '$lib/server/herd/quotaAdmin';
import type { Actions, PageServerLoad } from './$types';

export const load = (async ({ locals }) => {
    authorize(locals.access, 'herd.admin');
    return {
        pageTitle: "Quotas",
        breadcrumb: [{ title: "Quotas" }],
        defaults: herdSettings().quotas,
        overrides: await listOverrides(),
    };
}) satisfies PageServerLoad;

export const actions = {
    saveDefaults: formAction('herd.admin', DefaultsForm, async ({ fields }) => {
        await saveDefaults(fields);
        return { saved: true };
    }),
    addOverride: formAction('herd.admin', OverrideForm, async ({ access, fields }) => {
        await setOverride(fields, access.user);
        return { saved: true };
    }),
    removeOverride: formAction('herd.admin', OverrideKey, async ({ fields }) => {
        await removeOverride(fields);
        return { saved: true };
    }),
} satisfies Actions;
