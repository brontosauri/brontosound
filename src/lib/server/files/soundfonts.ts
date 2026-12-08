import { promises as fs } from 'fs';
import { error } from '@sveltejs/kit';
import { localDataRoot } from '$lib/server/config';
import { herdSettings } from '$lib/server/herd/herdSettings';
import { BUILT_IN_SYNTH, type Soundfont, type SoundfontChoice } from '$lib/files/soundfonts';
import type { User } from '$lib/db/entities/user';
import { apiUrl } from '$lib/api';

/** Folders of MIDI.js files, each a soundfont: its name the folder's, its files in the API */
const soundfontsRoot = `${localDataRoot}/soundfonts`;

/** The built-in synth, the folders in data/soundfonts, then the herd settings' URLs */
export async function listSoundfonts(): Promise<Soundfont[]> {
    const folders = await fs.readdir(soundfontsRoot, { withFileTypes: true }).catch(() => []);
    const local = folders
        .filter(entry => entry.isDirectory())
        .map(entry => ({ name: entry.name, url: soundfontUrl(entry.name) }));
    const all = [BUILT_IN_SYNTH, ...local, ...herdSettings().soundfonts];
    return all.filter((soundfont, i) => all.findIndex(other => other.name == soundfont.name) == i);
}

/** Where a soundfont of data/soundfonts is: the player adds its files' names */
function soundfontUrl(name: string): string {
    return apiUrl('GET /soundfonts/[soundfont]/[file]', { params: { soundfont: name, file: '' } });
}

/** The user's last pick, else the herd's default, else the first soundfont there is */
export async function soundfontChoice(user: User | undefined): Promise<SoundfontChoice> {
    const soundfonts = await listSoundfonts();
    const exists = (name?: string | null) => !!name && soundfonts.some(soundfont => soundfont.name == name);
    const selected = [user?.soundfont, herdSettings().defaultSoundfont].find(exists) ?? (soundfonts[1] ?? soundfonts[0]).name;
    return { soundfonts, selected };
}

/** A file of a soundfont: names only, nothing outside its folder */
export async function readSoundfontFile(soundfont: string, file: string): Promise<Buffer> {
    if ([soundfont, file].some(name => name.includes('/') || name.includes('\\') || name.startsWith('.'))) error(400, "Invalid name");
    return fs.readFile(`${soundfontsRoot}/${soundfont}/${file}`).catch(() => error(404, "No such soundfont file"));
}
