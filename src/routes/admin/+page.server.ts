import { z } from 'zod';
import { BandStorage } from '$lib/db/entities/band';
import { HerdRole } from '$lib/db/entities/user';
import { authorize } from '$lib/server/http/access';
import { formAction } from '$lib/server/http/forms';
import { Id } from '$lib/schemas';
import { listBands } from '$lib/server/herd/bandAdmin';
import { herdSettings } from '$lib/server/herd/herdSettings';
import { listUsers } from '$lib/server/herd/userAdmin';
import { emailReady } from '$lib/server/herd/mail';
import { dismissReport, hideReportedProfile, listReports } from '$lib/server/herd/reports';
import type { Actions, PageServerLoad } from './$types';

const RECENT = 8;

export const load = (async ({ locals }) => {
    authorize(locals.access, 'herd.admin');
    const [users, bands] = await Promise.all([listUsers(), listBands()]);
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const thisMonth = (date: Date) => new Date(date) >= monthStart;
    // What happened lately, from when people joined and bands were created
    const recent = [
        ...users.filter(user => !user.builtIn).map(user => ({ date: user.creationDate, what: `${user.name} joined the herd` })),
        ...bands.map(band => ({ date: band.creationDate, what: `${band.name} was created` })),
    ].sort((a, b) => +new Date(b.date) - +new Date(a.date)).slice(0, RECENT);

    return {
        pageTitle: herdSettings().herdName,
        breadcrumb: [],
        people: {
            users: users.length,
            admins: users.filter(user => user.herdRole == HerdRole.ADMIN).length,
            joinedThisMonth: users.filter(user => thisMonth(user.creationDate)).length,
            suspended: users.filter(user => user.suspended).length,
        },
        bands: {
            bands: bands.length,
            createdThisMonth: bands.filter(band => thisMonth(band.creationDate)).length,
            onWebdav: bands.filter(band => band.storage == BandStorage.WEBDAV).length,
            suspended: bands.filter(band => band.suspended).length,
        },
        recent,
        reports: await listReports(),
        emailReady: emailReady(),
    };
}) satisfies PageServerLoad;

const ReportForm = z.object({ report: Id });

export const actions = {
    dismissReport: formAction('herd.admin', ReportForm, ({ fields }) => dismissReport(fields.report)),
    hideProfile: formAction('herd.admin', ReportForm, ({ fields }) => hideReportedProfile(fields.report)),
} satisfies Actions;
