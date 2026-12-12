import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterAll, describe, expect, it } from 'vitest';

import { assertInside, FileNotFoundError, FilesystemStorage, isFolderName } from './storage';

const base = fs.mkdtempSync(path.join(os.tmpdir(), 'brontosound-storage-'));
fs.writeFileSync(path.join(base, 'bandSettings.json'), '{}'); // beside the band's folder: out of its reach
afterAll(() => fs.rmSync(base, { recursive: true }));

describe('filesystem storage', () => {
    const storage = new FilesystemStorage(path.join(base, 'band'));
    fs.mkdirSync(path.join(base, 'band/Songs/Autumn Leaves'), { recursive: true });
    fs.writeFileSync(path.join(base, 'band/Songs/Autumn Leaves/chords.chordpro'), 'chords');

    it("reads and lists inside the band's folder", async () => {
        expect(await storage.readTextFileContent('Songs/Autumn Leaves/chords.chordpro')).toBe('chords');
        expect((await storage.listFolder('Songs')).map(entry => entry.name)).toEqual(['Autumn Leaves']);
    });

    it('tells a missing file apart', async () => {
        await expect(storage.deleteFile('Songs/Autumn Leaves/nothing.txt')).rejects.toThrow(FileNotFoundError);
        await expect(storage.readFileStream('Songs/Autumn Leaves/nothing.txt')).rejects.toThrow(FileNotFoundError);
    });

    it("doesn't take other failures for a missing file", async () => {
        const reading = storage.readTextFileContent('Songs/Autumn Leaves'); // a folder
        await expect(reading).rejects.toThrow();
        await expect(reading).rejects.not.toThrow(FileNotFoundError);
    });

    it("refuses paths outside the band's folder", async () => {
        for (const outside of ['../bandSettings.json', 'Songs/../../bandSettings.json', '../../etc/passwd', 'Songs/x\0']) {
            await expect(storage.readTextFileContent(outside)).rejects.toThrow("Outside the band's folder");
        }
        await expect(storage.writeFile('Songs/../../written.txt', new Uint8Array())).rejects.toThrow("Outside the band's folder");
        expect(fs.existsSync(path.join(base, 'written.txt'))).toBe(false);
    });
});

describe('paths', () => {
    it('stay inside the root, in POSIX syntax too (WebDAV)', () => {
        expect(() => assertInside('/Songs', '/Songs/a/..b', path.posix)).not.toThrow();
        expect(() => assertInside('/Songs', path.posix.join('/', 'Songs/../x'), path.posix)).toThrow();
        expect(() => assertInside('/Songs', '/Songsx', path.posix)).toThrow();
    });

    it('accept single folder names only', () => {
        expect(isFolderName('Autumn Leaves')).toBe(true);
        for (const name of ['', '.', '..', 'a/b', 'a\\b', '../x', 7]) {
            expect(isFolderName(name)).toBe(false);
        }
    });
});
