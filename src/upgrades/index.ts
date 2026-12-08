import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import TypeOrm from '$lib/db';
import { localDataRoot } from '$lib/server/config';
import { adoptMigrations } from './adoptMigrations';

// Brings an instance's data to this release, at startup (docs/upgrades.md): the database's migrations
// (src/lib/db/migrations), then the upgrade steps of its files. Each step is a file here, `<yyyymmdd>-<what>.ts`, its
// default export the step; each runs once per instance, in name order

type Step = () => Promise<void>;

const steps = import.meta.glob<Step>('./[0-9]*.ts', { import: 'default' });

/** Runs the migrations and steps this instance's data hasn't been through */
export async function upgradeData(): Promise<void> {
    const db = await TypeOrm.getDb();
    await adoptMigrations(db);
    await db.runMigrations({ transaction: 'each' });
    await runSteps(steps, `${localDataRoot}/upgrades.json`);
}

/**
 * Runs the steps `record` doesn't list, and lists each once it ran: one that fails stops Brontosound, and runs again at
 * the next start. Without a record the data is new, in this release's shape: every step is listed, none runs
 */
export async function runSteps(steps: Record<string, () => Promise<Step>>, record: string): Promise<void> {
    const files = Object.keys(steps).sort();
    const nameOf = (file: string) => file.replace(/^\.\/|\.ts$/g, '');
    const save = (done: string[]) => {
        writeFileSync(`${record}.tmp`, JSON.stringify({ done }, null, 2) + '\n');
        renameSync(`${record}.tmp`, record);
    };
    if (!existsSync(record)) {
        return save(files.map(nameOf));
    }
    const done: string[] = JSON.parse(readFileSync(record, 'utf-8')).done ?? [];
    for (const file of files.filter(file => !done.includes(nameOf(file)))) {
        console.info(`Files: running upgrade step ${nameOf(file)}`);
        await (await steps[file]())();
        done.push(nameOf(file));
        save(done);
    }
}
