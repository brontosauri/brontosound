import { redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { BandStorage } from '$lib/db/entities/band';
import { bandAppUrl } from '$lib/urls';
import { BandName } from '$lib/schemas';
import { deleteBand } from '$lib/server/herd/bandAdmin';
import { BandProfileForm, renameBand, saveBandProfile, saveBandStorage, saveLogo, StorageForm, testWebdav, WebdavForm } from '$lib/server/bands/bandSettings';
import { formAction } from '$lib/server/http/forms';
import { PictureForm } from '$lib/server/users/pictures';
import { herdSettings } from '$lib/server/herd/herdSettings';
import { herdStorage } from '$lib/server/herd/quotas';
import { authorize } from '$lib/server/http/access';
import type { Actions, PageServerLoad } from './$types';

export const load = (async ({ locals }) => {
    const { band } = authorize(locals.access, 'band.read');
    return {
        pageTitle: "Settings",
        breadcrumb: [{ title: "Settings", href: bandAppUrl(band.handle, "/settings") }],
        settings: {
            name: band.name,
            storage: band.storage,
            webdavServer: band.webdavServer ?? '',
            webdavUsername: band.webdavUsername ?? '',
            webdavSongsFolder: band.webdavSongsFolder ?? 'Songs',
        },
        profile: {
            visibility: band.visibility, about: band.about, genres: band.genres, city: band.city,
            publicEmail: band.publicEmail, links: band.links, showGigs: band.showGigs, showMembers: band.showMembers,
        },
        herdStorage: band.storage == BandStorage.HERD ? await herdStorage(band) : null,
        webdavAllowed: herdSettings().webdavAllowed || band.storage == BandStorage.WEBDAV,
    };
}) satisfies PageServerLoad;

export const actions = {
    rename: formAction('band.manage', z.object({ name: BandName }), async ({ access, fields }) => {
        await renameBand(access.band, fields.name);
        return { saved: 'general' };
    }),
    uploadLogo: formAction('band.manage', PictureForm, async ({ access, fields }) => {
        await saveLogo(access.band, fields.picture);
        return { saved: 'general' };
    }),
    saveProfile: formAction('band.manage', BandProfileForm, async ({ access, fields }) => {
        await saveBandProfile(access.band, fields);
        return { saved: 'profile' };
    }),
    saveStorage: formAction('band.manage', StorageForm, async ({ access, fields }) => {
        await saveBandStorage(access.band, fields);
        return { saved: 'storage' };
    }),
    testStorage: formAction('band.manage', WebdavForm, async ({ access, fields }) => {
        return { test: await testWebdav(access.band, fields) };
    }, 'testError'),
    delete: formAction('band.manage', z.object({ confirmation: z.string() }), async ({ access, fields }) => {
        await deleteBand(access.band.id, fields.confirmation);
        redirect(303, '/home');
    }, 'deleteError'),
} satisfies Actions;
