import TypeOrm from '$lib/db';
import { Band, BandRole, BandStorage, Membership } from '$lib/db/entities/band';
import type { User } from '$lib/db/entities/user';
import { claimHandle } from '../users/handles';
import { herdSettings } from '../herd/herdSettings';
import { checkCanCreateBand } from '../herd/quotas';
import { bandStorage, songsFolderOf } from '../files/bandStorage';

/** A band, by its handle (in pages' addresses) or its id */
export type BandKey = { handle: string } | { id: number };

/** A new band on herd storage, its creator its owner, within the bands they may create */
export async function createBand({ name, handle }: { name: string, handle: string }, creator: User): Promise<Band> {
    await checkCanCreateBand(creator);
    const band = await claimHandle(handle, async () => (await TypeOrm.getDb()).transaction(async manager => {
        const band = await manager.save(manager.create(Band, {
            name, handle,
            storage: BandStorage.HERD,
            herdFolder: `${herdSettings().herdStorageFolder}/${handle}`,
            createdBy: { id: creator.id },
        }));
        await manager.insert(Membership, { band: { id: band.id }, user: { id: creator.id }, role: BandRole.OWNER });
        return band;
    }));
    await (await bandStorage(band)).createDirectory(songsFolderOf(band));
    return band;
}

export async function findBand(band: BandKey): Promise<Band | null> {
    return (await TypeOrm.getRepository(Band)).findOneBy(band);
}
