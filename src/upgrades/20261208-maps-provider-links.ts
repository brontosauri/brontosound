import TypeOrm from '$lib/db';
import { LiveVenueLink, LiveVenueLinkSource } from '$lib/dbEntities/live';

/** Links Google Maps found, before other maps providers, are found with the venue's place like any other */
export default async function upgrade(): Promise<void> {
    const links = await TypeOrm.getRepository(LiveVenueLink);
    await links.createQueryBuilder()
        .update()
        .set({ source: LiveVenueLinkSource.MAPS_PROVIDER })
        .where("source = 'GOOGLE_MAPS'")
        .execute();
}
