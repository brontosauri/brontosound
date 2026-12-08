import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { runSteps } from './index';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'brontosound-upgrades-'));
afterAll(() => fs.rmSync(folder, { recursive: true }));

const ran: string[] = [];
const step = (name: string, fails = false) => async () => async () => {
    if (fails) throw new Error(`${name} failed`);
    ran.push(name);
};
const record = (name: string, done?: string[]) => {
    const file = path.join(folder, name);
    if (done) fs.writeFileSync(file, JSON.stringify({ done }));
    return file;
};
const doneIn = (file: string) => JSON.parse(fs.readFileSync(file, 'utf-8')).done;

describe('upgrade steps', () => {
    it("don't run on new data: they are all listed as done", async () => {
        const file = record('new.json');
        await runSteps({ './20270101-a.ts': step('a'), './20270201-b.ts': step('b') }, file);
        expect(ran).toEqual([]);
        expect(doneIn(file)).toEqual(['20270101-a', '20270201-b']);
    });

    it('run once each, in name order, those the data has not been through', async () => {
        const file = record('old.json', ['20270101-a']);
        const steps = { './20270301-c.ts': step('c'), './20270101-a.ts': step('a'), './20270201-b.ts': step('b') };
        await runSteps(steps, file);
        await runSteps(steps, file);
        expect(ran).toEqual(['b', 'c']);
        expect(doneIn(file)).toEqual(['20270101-a', '20270201-b', '20270301-c']);
    });

    it('stop at one that fails, which runs again next time', async () => {
        ran.length = 0;
        const file = record('failing.json', []);
        await expect(runSteps({ './20270101-a.ts': step('a'), './20270201-b.ts': step('b', true) }, file)).rejects.toThrow('b failed');
        expect(doneIn(file)).toEqual(['20270101-a']);
    });
});
