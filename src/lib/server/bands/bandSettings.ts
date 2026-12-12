import { error } from '@sveltejs/kit';
import { z } from 'zod';
import TypeOrm from '$lib/db';
import { Band, BandStorage } from '$lib/db/entities/band';
import { Visibility } from '$lib/db/entities/user';
import { pathJoin } from '$lib/urls';
import { Checkbox, Email, optional, WebLink } from '$lib/schemas';
import { forgetStorageUsed } from '../herd/quotas';
import { herdSettings } from '../herd/herdSettings';
import { checkServerAddress } from '../http/publicAddress';
import { savePicture } from '../users/pictures';
import { FileNotFoundError, isFolderName, WebdavError, WebdavStorage } from '../files/storage';

// What owners change of their band (Band › Settings): its name, profile and logo, and where its files are

const Field = z.string().trim().max(100);

/** One link per line, up to 10 */
const Links = z.string()
    .max(2000)
    .transform(lines => lines.split('\n').map(line => line.trim()).filter(Boolean).slice(0, 10))
    .pipe(z.array(WebLink));

/** The profile form: what the herd and the web see at /@handle */
export const BandProfileForm = z.object({
    visibility: z.enum(Visibility),
    about: z.string().trim().max(2000),
    genres: Field,
    city: Field,
    publicEmail: optional(Email.max(100)),
    links: Links,
    showGigs: Checkbox,
    showMembers: Checkbox,
});

/** The band's own WebDAV, as the storage form gives it; a password left blank is the saved one */
export const WebdavForm = z.object({
    webdavServer: z.string().trim().max(2000),
    webdavUsername: z.string().trim().max(500),
    webdavPassword: z.string().max(500),
    webdavSongsFolder: z.string()
        .trim()
        .overwrite(folder => folder.replace(/^\/+|\/+$/g, ''))
        .refine(folder => folder.split('/').every(isFolderName), 'The songs folder is a path of folder names, like "Band/Songs"'),
});

/** The storage form: herd storage, or the band's own WebDAV */
export const StorageForm = z.discriminatedUnion('storage', [
    z.object({ storage: z.literal(BandStorage.HERD) }),
    WebdavForm.extend({ storage: z.literal(BandStorage.WEBDAV) }),
]);

export async function renameBand(band: Band, name: string): Promise<void> {
    await (await TypeOrm.getRepository(Band)).update(band.id, { name });
}

export async function saveBandProfile(band: Band, { publicEmail, ...profile }: z.output<typeof BandProfileForm>): Promise<void> {
    await (await TypeOrm.getRepository(Band)).update(band.id, { ...profile, publicEmail: publicEmail ?? '' });
}

/** A dark logo on a transparent background: the header shows it white */
export async function saveLogo(band: Band, file: File): Promise<void> {
    const logo = await savePicture(file, band.logo);
    await (await TypeOrm.getRepository(Band)).update(band.id, { logo });
}

type WebdavSettings = z.output<typeof WebdavForm>;

/** The WebDAV settings an owner sent, its server checked, with the saved password if they left it blank */
async function webdavSettings(band: Band, webdav: WebdavSettings): Promise<WebdavSettings> {
    await checkServerAddress(webdav.webdavServer, herdSettings().webdavLocalServers);
    return { ...webdav, webdavPassword: webdav.webdavPassword || await savedPassword(band) };
}

async function savedPassword(band: Band): Promise<string> {
    const saved = await (await TypeOrm.getRepository(Band)).createQueryBuilder('band')
        .addSelect('band.webdavPassword').where('band.id = :id', { id: band.id }).getOneOrFail();
    return saved.webdavPassword ?? '';
}

/** Moves the band's files to herd storage or its own WebDAV. Files aren't moved: owners copy them first */
export async function saveBandStorage(band: Band, choice: z.output<typeof StorageForm>): Promise<void> {
    const bands = await TypeOrm.getRepository(Band);
    if (choice.storage == BandStorage.HERD) {
        await bands.update(band.id, { storage: choice.storage });
    } else {
        if (band.storage != BandStorage.WEBDAV && !herdSettings().webdavAllowed) error(403, "This herd's admins haven't enabled WebDAV for bands");
        const { storage, ...webdav } = choice;
        await bands.update(band.id, { storage, ...await webdavSettings(band, webdav) });
    }
    forgetStorageUsed(band);
}

export interface StorageTest {
    read: string | null; // what went wrong, or null
    write: string | null;
}

const TEST_FILE = 'brontosound-connection-test.tmp';

/** Lists the songs folder of the WebDAV server in the form, then writes and deletes a file in it */
export async function testWebdav(band: Band, webdav: WebdavSettings): Promise<StorageTest> {
    const settings = await webdavSettings(band, webdav);
    const storage = new WebdavStorage(settings.webdavServer, settings.webdavUsername, settings.webdavPassword,
        herdSettings().webdavConcurrentConnections);
    const attempt = async (check: () => Promise<unknown>) => check().then(() => null, problemOf);
    return {
        read: await attempt(() => storage.listFolder(settings.webdavSongsFolder)),
        write: await attempt(async () => {
            const file = pathJoin(settings.webdavSongsFolder, TEST_FILE);
            await storage.writeTextFile('Temporary file created by Brontosound to test the connection. Safe to delete.', file);
            await storage.deleteFile(file);
        }),
    };
}

/** What the WebDAV server got wrong, for the owner: never its own reply, which may come from anywhere the address
 *  points. Any other error is Brontosound's, and is thrown on */
function problemOf(e: unknown): string {
    if (e instanceof FileNotFoundError) return "There's no such songs folder on the server";
    if (!(e instanceof WebdavError)) throw e;
    if (e.status == 401 || e.status == 403) return 'The server refused the username or password';
    if (e.status == 404) return "There's no such folder on the server";
    if (e.status == 507) return 'The server is full';
    return "Couldn't reach a WebDAV server at this address";
}
