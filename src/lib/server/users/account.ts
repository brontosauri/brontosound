import { error } from '@sveltejs/kit';
import TypeOrm from '$lib/db';
import type { Membership } from '$lib/db/entities/band';
import { User } from '$lib/db/entities/user';
import type { Me, MeChanges, MyBand, NewPasswordCheck, PasswordCheck } from '$lib/api/account';
import { listMemberships } from '../bands/members';
import { pictureUrl } from './pictures';
import { listSoundfonts } from '../files/soundfonts';
import { breachWarning } from '../auth/newPassword';

// The caller's account: who they are, and the bands they're in. The API's endpoints and the pages share these, from
// the caller's Access

export function meOf(user: User): Me {
    return {
        id: user.id,
        name: user.name,
        handle: user.handle,
        avatar: pictureUrl(user.avatar),
        herdRole: user.herdRole,
        locale: user.locale,
        soundfont: user.soundfont ?? null,
    };
}

export async function changeMe(user: User, changes: MeChanges): Promise<Me> {
    if (changes.soundfont !== undefined && !await isSoundfont(changes.soundfont)) error(400, 'soundfont: no such soundfont');
    const users = await TypeOrm.getRepository(User);
    if (Object.keys(changes).length) await users.update(user.id, changes);
    return meOf(await users.findOneByOrFail({ id: user.id }));
}

export async function listMyBands(user: User): Promise<MyBand[]> {
    return (await listMemberships(user.id)).map(myBandOf);
}

/** A band of the caller's: their membership, with its band */
export function myBandOf({ band, role }: Membership): MyBand {
    return { id: band.id, handle: band.handle, name: band.name, logo: pictureUrl(band.logo), role };
}

export async function checkPassword({ password }: NewPasswordCheck): Promise<PasswordCheck> {
    return { warning: await breachWarning(password) };
}

async function isSoundfont(name: string): Promise<boolean> {
    return (await listSoundfonts()).some(soundfont => soundfont.name == name);
}
