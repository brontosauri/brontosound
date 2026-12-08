import TypeOrm from '$lib/db';
import { Band } from '$lib/dbEntities/band';
import { User } from '$lib/dbEntities/user';

const OLD_URL = '/pictures/';

/** Avatars and logos keep their picture's id, where they kept its URL, /pictures/<id> */
export default async function upgrade(): Promise<void> {
    await keepIds(User, 'avatar');
    await keepIds(Band, 'logo');
}

async function keepIds(entity: typeof User | typeof Band, column: string): Promise<void> {
    const rows = await TypeOrm.getRepository(entity);
    await rows.createQueryBuilder()
        .update()
        .set({ [column]: () => `substr(${column}, ${OLD_URL.length + 1})` })
        .where(`${column} LIKE :oldUrl`, { oldUrl: `${OLD_URL}%` })
        .execute();
}
