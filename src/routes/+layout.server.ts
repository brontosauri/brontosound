import { googleClient, herdSettings, Registrations } from '$lib/server/herd/herdSettings';
import { emailReady } from '$lib/server/herd/mail';
import { upcomingChanges } from '$lib/server/herd/legal/documents';
import { meOf } from '$lib/server/users/account';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
  const { user } = locals.access;
  const me = user && meOf(user);
  return {
    herdName: herdSettings().herdName,
    herdContact: herdSettings().contactEmail,
    registrationsOpen: herdSettings().registrations == Registrations.OPEN,
    emailReady: emailReady(),
    googleSignIn: !!googleClient(),
    locale: me?.locale ?? herdSettings().locale, // for dates ($lib/ui/dates.ts)
    user: me,
    avatar: me ? me.avatar ?? (await locals.auth())?.user?.image ?? null : null, // theirs, else Google's
    legalChanges: user ? await upcomingChanges() : [], // published, not yet in force
  }
};
