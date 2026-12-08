import { DataSource } from 'typeorm';
import Baseline from '$lib/db/migrations/1796803051077-Baseline';

/**
 * Instances made before migrations, up to 0.3, have the baseline's schema, which `synchronize` made: it's recorded as
 * run, and the migrations after it run. Delete once every instance has run 0.4
 */
export async function adoptMigrations(db: DataSource): Promise<void> {
    if (!await hasTable(db, 'user') || await hasTable(db, 'migrations')) return;
    console.info(`Database: made before migrations, its schema is ${Baseline.name}'s`);
    const baselineOnly = new DataSource({ ...db.options, migrations: [Baseline] });
    await baselineOnly.initialize();
    await baselineOnly.runMigrations({ fake: true });
    await baselineOnly.destroy();
}

async function hasTable(db: DataSource, name: string): Promise<boolean> {
    const tables = await db.query(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?`, [name]);
    return tables.length > 0;
}
