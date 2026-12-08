import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { BreachedPasswords, herdSettings, Registrations, saveHerdSettings } from '$lib/server/herd/herdSettings';
import { herdSettingEntries } from '$lib/server/herd/herdSettingEntries';
import { authorize } from '$lib/server/http/access';
import { AllFields, formAction } from '$lib/server/http/forms';
import { settingsFields } from '$lib/server/http/settingsForm';
import { parse } from '$lib/server/http/validation';
import { Email, optional } from '$lib/schemas';
import { listSoundfonts } from '$lib/server/files/soundfonts';
import { testSmtp } from '$lib/server/herd/mail';
import { MAPS_PROVIDERS } from '$lib/maps/providers';
import { LOCALES } from '$lib/ui/locales';
import type { SettingsSection } from '$lib/components/settings/settingEntries';
import type { Actions, PageServerLoad } from './$types';

const EMAIL_SECTION = 'email';


/** The herd settings form, with the saved values. `origin`: this site's, for Google's redirect URI */
async function sections(origin: string): Promise<SettingsSection[]> {
    const { text, number, toggle, secret, lines, choice } = herdSettingEntries();
    const added = (await listSoundfonts()).map(({ name }) => ({ value: name, name }));
    const soundfonts = [{ value: '', name: 'The first one after the synth' }, ...added];
    return [
        { id: "herd", title: "Herd", entries: [
            text("Herd name", "herdName"),
            text("Tagline", "tagline"),
            text("Contact email", "contactEmail", "Shown when registrations are closed, and in the footer.", 'email'),
            choice("Default language and dates", "locale", LOCALES, "Each person can pick their own."),
            lines("Herd rules", "rules", "One paragraph per line. At /rules: part of the Terms."),
        ] },
        { id: "signin", title: "Joining and signing in", entries: [
            choice("Who can join", "registrations", [
                { value: Registrations.OPEN, name: "Open: anyone can join the herd" },
                { value: Registrations.INVITE, name: "Invite only: a band's invite link lets someone join" },
                { value: Registrations.CLOSED, name: "Closed: only admins add people, in Users" },
            ]),
            toggle("New accounts confirm their email", "confirmEmails", "Needs outgoing email, below."),
            number("Accounts created per address, per hour", "signUpsPerAddress", "0: no limit. People behind one router or proxy share an address."),
            choice("New passwords found in data breaches", "breachedPasswordCheck", [
                { value: BreachedPasswords.OFF, name: "Allowed, unchecked" },
                { value: BreachedPasswords.WARN, name: "Allowed, with a warning" },
                { value: BreachedPasswords.REFUSE, name: "Refused" },
            ], "Checks Have I Been Pwned with the first 5 characters of the password's hash."),
            number("Failed sign-ins that block an address for 15 minutes", "failedSignInsPerAddress", "0: never. Stops password guessing across accounts, but blocks everyone sharing that address."),
            toggle("Admins must use two-step verification", "adminsNeedTwoStep", "Admins without it open the admin pages once they turn it on in their profile."),
            toggle("Built-in admin can sign in", "adminPasswordSignIn", "Its password is in config/config.json (npm run hash-password). Turn it off once another admin exists."),
            toggle("Google sign-in", "googleSignIn", `Joining with Google follows who can join. Redirect URI for the OAuth client: ${origin}/auth/callback/google`),
            { ...text("Google client ID", "googleClientId", undefined, 'verbatim'), enabledBy: "googleSignIn" },
            { ...secret("Google client secret", "googleClientSecret"), enabledBy: "googleSignIn" },
        ] },
        { id: EMAIL_SECTION, title: "Outgoing email", hint: "For email invites, password links and address checks. Without it, you and band owners pass links on yourselves.", entries: [
            text("SMTP server", "smtpHost", undefined, 'verbatim'),
            number("Port", "smtpPort", "587 (STARTTLS) or 465 (TLS)."),
            text("Username", "smtpUsername", undefined, 'verbatim'),
            secret("Password", "smtpPassword"),
            text("From", "smtpFrom", 'Like "Riverside herd <hello@riverside.example>".', 'verbatim'),
        ] },
        { id: "storage", title: "Storage", entries: [
            text("Herd storage folder", "herdStorageFolder", "In data/files: each new band on herd storage gets its folder here. Bands never see this path.", 'verbatim'),
            toggle("Bands can use their own WebDAV", "webdavAllowed", "Owners pick it in their band's storage settings. Turning it off keeps current WebDAV bands working."),
            toggle("WebDAV servers may be on this herd's network", "webdavLocalServers", "Only if you trust every band: otherwise they could reach what only this server can."),
            number("WebDAV connections per band", "webdavConcurrentConnections"),
        ] },
        { id: "maps", title: "Maps", hint: "The provider draws venue maps and finds places for every band, with its own key.", entries: [
            choice("Provider", "mapsProvider", Object.entries(MAPS_PROVIDERS).map(([value, { name }]) => ({ value, name }))),
            text("OpenStreetMap tile server", "osmTileServer", undefined, 'url'),
            text("Nominatim server", "osmNominatimServer", "Check the public server's usage policy first.", 'url'),
            secret("Mapbox token", "mapboxToken"),
            secret("HERE API key", "hereApiKey"),
            secret("Google Maps token", "googlemapsToken"),
        ] },
        { id: "soundfonts", title: "Soundfonts and YouTube", hint: "MIDI files play through these. Each person picks one in the player.", entries: [
            choice("Default soundfont", "defaultSoundfont", soundfonts),
            toggle("Play YouTube links through Invidious", "ytInvidiousEnabled", "No Google tracking in the practice player."),
            text("Invidious server", "ytInvidiousServer", undefined, 'url'),
        ] },
        { id: "backline", title: "Backline", entries: [
            lines("STUN servers", "backlineStunServers", "One per line. They tell Backline and browsers their public address, for a direct path between networks. Empty: everything goes through this server. Guest limits are in Quotas.", 'verbatim'),
        ] },
    ];
}

export const load = (async ({ locals, url }) => {
    authorize(locals.access, 'herd.admin');
    return {
        pageTitle: "Herd settings",
        breadcrumb: [{ title: "Herd settings" }],
        sections: await sections(url.origin),
        soundfonts: herdSettings().soundfonts,
        testEmailTo: authorize(locals.access, 'herd.admin').user.email ?? '',
    };
}) satisfies PageServerLoad;

/** The fields of section `id`, parsed: what to save */
async function sectionValues(id: unknown, fields: object, origin: string) {
    const section = (await sections(origin)).find(section => section.id == id);
    if (!section) error(400, 'No such section');
    return parse(settingsFields(section.entries), fields);
}

const SoundfontForm = z.object({
    name: z.string().trim().min(1, 'A soundfont needs a name').max(100),
    url: z.string().trim().regex(/^https:\/\/[^/]/, 'A soundfont needs an https:// address').max(2000),
});

export const actions = {
    // One section's settings: the form sends only its fields
    save: formAction('herd.admin', AllFields.extend({ section: z.string() }), async ({ fields, event }) => {
        await saveHerdSettings(await sectionValues(fields.section, fields, event.url.origin));
        return { saved: true };
    }),
    addSoundfont: formAction('herd.admin', SoundfontForm, async ({ fields: { name, url } }) => {
        if ((await listSoundfonts()).some(soundfont => soundfont.name == name)) error(409, `There's already a soundfont called ${name}`);
        await saveHerdSettings({ soundfonts: [...herdSettings().soundfonts, { name, url }] });
        return { saved: true };
    }),
    removeSoundfont: formAction('herd.admin', z.object({ name: z.string() }), async ({ fields }) => {
        await saveHerdSettings({ soundfonts: herdSettings().soundfonts.filter(soundfont => soundfont.name != fields.name) });
        return { saved: true };
    }),
    // The outgoing email fields as they are in the form, saved or not: they stay there to fix
    // Without an address, it only connects
    testEmail: formAction('herd.admin', AllFields.extend({ testEmailTo: optional(Email) }), async ({ fields, event }) => {
        const smtp = await sectionValues(EMAIL_SECTION, fields, event.url.origin);
        const to = fields.testEmailTo ?? '';
        await testSmtp({ ...herdSettings(), ...smtp }, to);
        return { smtpWorks: true, emailed: to };
    }, 'smtpError'),
} satisfies Actions;
