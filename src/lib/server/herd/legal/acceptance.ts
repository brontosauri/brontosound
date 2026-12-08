import { error } from '@sveltejs/kit';
import { z } from 'zod';
import TypeOrm from '$lib/db';
import { User } from '$lib/db/entities/user';
import { Checkbox } from '$lib/schemas';
import { herdSettings } from '../herdSettings';
import { termsVersion } from './documents';

// Accepting the Terms: at sign-up, or after joining with Google (/accept). Recorded on the User

export type TermsAcceptance = Pick<User, 'termsAcceptedAt' | 'termsVersion'>;

/** What the Terms checkboxes say (TermsCheckboxes.svelte) */
export function termsCheckboxes() {
    const { minimumAge, signUpConsent } = herdSettings();
    return { minimumAge, consent: signUpConsent };
}

/** The Terms checkboxes, in a form */
export const TermsForm = z.object({ terms: Checkbox, consent: Checkbox });

/** The Terms checkboxes a form sent, refused unless ticked: what to save on the User */
export async function termsAcceptance({ terms, consent }: z.output<typeof TermsForm>): Promise<TermsAcceptance> {
    if (!terms || (herdSettings().signUpConsent && !consent)) {
        error(400, 'Tick the boxes to accept the Terms');
    }
    return { termsAcceptedAt: new Date(), termsVersion: await termsVersion() };
}

/** Unlocks the app for someone who joined with Google */
export async function acceptTerms(user: User, boxes: z.output<typeof TermsForm>): Promise<void> {
    await (await TypeOrm.getRepository(User)).update(user.id, { ...await termsAcceptance(boxes), mustAcceptTerms: false });
}
