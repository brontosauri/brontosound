import { error } from '@sveltejs/kit';
import { z } from 'zod';
import TypeOrm from '$lib/db';
import { User, Visibility } from '$lib/db/entities/user';
import { LOCALES } from '$lib/ui/locales';
import { Checkbox, Handle, optional, WebLink } from '$lib/schemas';
import { claimHandle } from './handles';
import { pictureUrl, savePicture } from './pictures';
import { isBuiltInAdmin, loginOf } from '.';

// What each person changes of their own profile (/me), and shows at /@handle

const Field = z.string().trim().max(100);

const Locale = z.string().refine(locale => LOCALES.some(({ value }) => value == locale), 'Unknown language');

/** The details form: their name and language, and their handle until they have one */
export const DetailsForm = z.object({
    name: Field.min(1, 'Your display name, please'),
    locale: optional(Locale),
    handle: optional(Handle),
});

/** The public profile form: what /@handle shows, and to whom */
export const ProfileForm = z.object({
    website: optional(WebLink.max(300)),
    instruments: Field,
    city: Field,
    about: z.string().trim().max(2000),
    visibility: z.enum(Visibility),
    showBands: Checkbox,
});

export async function saveDetails(user: User, { name, locale, handle }: z.output<typeof DetailsForm>): Promise<void> {
    if (handle) await pickHandle(user, handle);
    await (await TypeOrm.getRepository(User)).update(user.id, { name, locale: locale ?? null });
}

export async function saveProfile(user: User, { website, ...profile }: z.output<typeof ProfileForm>): Promise<void> {
    await (await TypeOrm.getRepository(User)).update(user.id, { ...profile, website: website ?? '' });
}

/** Picks the user's handle, once: then only herd admins change it */
async function pickHandle(user: User, handle: string): Promise<void> {
    if (user.handle) error(400, 'Your handle is set: ask the herd\'s admins to change it');
    await claimHandle(handle, async () => (await TypeOrm.getRepository(User)).update(user.id, { handle }));
}

export async function saveAvatar(user: User, file: File): Promise<void> {
    const avatar = await savePicture(file, user.avatar);
    await (await TypeOrm.getRepository(User)).update(user.id, { avatar });
}

export async function getProfile(id: number) {
    const user = await (await TypeOrm.getRepository(User)).createQueryBuilder('user')
        .addSelect('user.passwordHash')
        .where('user.id = :id', { id })
        .getOneOrFail();
    const { name, handle, email, herdRole, about, instruments, city, website, visibility, showBands, locale, avatar } = user;
    return {
        name, handle, email, herdRole, about, instruments, city, website, visibility, showBands, locale,
        avatar: pictureUrl(avatar),
        login: loginOf(user),
        hasPassword: !!user.passwordHash,
        twoStepEnabled: user.totpEnabled,
        isDefaultAdmin: isBuiltInAdmin(user),
    };
}
