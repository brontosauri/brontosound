import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { localDataRoot } from '$lib/server/config';

// Upgrade steps (docs/upgrades.md): what brings an instance's data from the previous release to this one. Each is a file
// here, `<yyyymmdd>-<what>.ts`, its default export the step; each runs once per instance, in name order, at startup

type Step = () => Promise<void>;

const steps = import.meta.glob<Step>('./[0-9]*.ts', { import: 'default' });

/** Runs the steps this instance's data hasn't been through */
export async function upgradeData(): Promise<void> {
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
        console.info(`Upgrading the data: ${nameOf(file)}`);
        await (await steps[file]())();
        done.push(nameOf(file));
        save(done);
    }
}
