import TypeOrm from '$lib/db';

/** Backline signs in with OAuth, where it had links of its own: they go, and each Backline signs in again */
export default async function upgrade(): Promise<void> {
    await (await TypeOrm.getDb()).query('DROP TABLE IF EXISTS backline_link');
}
