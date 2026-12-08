import { z } from 'zod';
import { LegalDocument } from '$lib/db/entities/legal';
import { LEGAL_TITLES } from '$lib/herd/legal';
import { authorize } from '$lib/server/http/access';
import { saveHerdSettings } from '$lib/server/herd/herdSettings';
import { herdSettingEntries } from '$lib/server/herd/herdSettingEntries';
import { settingsFields } from '$lib/server/http/settingsForm';
import { AllFields, formAction } from '$lib/server/http/forms';
import { parse } from '$lib/server/http/validation';
import { Checkbox } from '$lib/schemas';
import { checkDraft, discardDraft, findDraft, NOTICE_DAYS, publishDraft, publishedVersions, saveDraft, templateText } from '$lib/server/herd/legal/documents';
import { recipientCount } from '$lib/server/herd/legal/announce';
import type { Actions, PageServerLoad } from './$types';

async function documentView(document: LegalDocument) {
    const [draft, published] = await Promise.all([findDraft(document), publishedVersions(document)]);
    return {
        document,
        title: LEGAL_TITLES[document],
        published: published.map(({ effectiveDate }) => effectiveDate),
        draft: draft ? { text: draft.text, changelog: draft.changelog, effectiveDate: draft.effectiveDate }
            : { text: published[0]?.text ?? templateText(document), changelog: '', effectiveDate: daysFromNow(published.length ? NOTICE_DAYS : 0) },
        hasDraft: !!draft,
    };
}

/** Herd settings the Terms ask at sign-up */
function settings() {
    const { text, number } = herdSettingEntries();
    return [
        number("Minimum age", "minimumAge"),
        text("Second sign-up checkbox", "signUpConsent", "People must tick it too. For clauses your law asks them to approve on their own."),
    ];
}

const daysFromNow = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

export const load = (async ({ locals }) => {
    authorize(locals.access, 'herd.admin');
    return {
        pageTitle: "Legal texts",
        breadcrumb: [{ title: "Legal texts" }],
        settings: settings(),
        documents: await Promise.all(Object.values(LegalDocument).map(documentView)),
        noticeDays: NOTICE_DAYS,
        recipients: await recipientCount(),
    };
}) satisfies PageServerLoad;

const DocumentForm = z.object({ document: z.enum(LegalDocument) });

/** The draft's editor */
const DraftForm = DocumentForm.extend({
    text: z.string().max(200_000),
    changelog: z.string().trim().max(10_000),
    effectiveDate: z.string(),
});

/** The draft's editor, and how its publishing is announced */
const PublishForm = DraftForm.extend({
    banner: Checkbox,
    email: Checkbox,
    emailText: z.string().trim().max(10_000).default(''),
});

export const actions = {
    saveSettings: formAction('herd.admin', AllFields, ({ fields }) => saveHerdSettings(parse(settingsFields(settings()), fields))),
    saveDraft: formAction('herd.admin', DraftForm, ({ fields: { document, ...draft } }) => saveDraft(document, draft)),
    fillFromTemplate: formAction('herd.admin', DraftForm, ({ fields: { document, ...draft } }) =>
        saveDraft(document, { ...draft, text: templateText(document) })),
    // Before asking how to announce a change: saves the draft, and refuses one that can't be published
    review: formAction('herd.admin', DraftForm, async ({ fields: { document, ...draft } }) => {
        await saveDraft(document, draft);
        await checkDraft(document);
    }),
    publish: formAction('herd.admin', PublishForm, async ({ fields: { document, banner, email, emailText, ...draft } }) => {
        await saveDraft(document, draft);
        await publishDraft(document, { banner, email: email ? emailText : null });
    }),
    discardDraft: formAction('herd.admin', DocumentForm, ({ fields }) => discardDraft(fields.document)),
} satisfies Actions;
