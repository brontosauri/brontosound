import { PassThrough, Readable } from 'node:stream';
import path from 'node:path';
import { ZipArchive } from 'archiver';
import { BandStorage, type Band } from '$lib/db/entities/band';
import { herdFolderPath, songsFolderOf } from '../files/bandStorage';
import { listGigs } from './gigs';
import { listMembers } from './members';
import { listSongs } from '../files/songs';
import { listVenues } from './venues';

// "Export band" (owners): a ZIP of the band, its own backup. band.json holds its records, as the API shows them;
// songs/ its files, when they're on herd storage. A band's own WebDAV keeps its files itself: JSON only

/** The ZIP, streamed as it's made */
export async function bandExport(band: Band): Promise<ReadableStream> {
    const zip = new ZipArchive({ zlib: { level: 6 } });
    const output = new PassThrough();
    zip.on('error', e => output.destroy(e));
    zip.pipe(output);
    zip.append(JSON.stringify(await bandRecords(band), null, 2), { name: 'band.json' });
    if (band.storage == BandStorage.HERD) {
        zip.directory(path.join(herdFolderPath(band), songsFolderOf(band)), 'songs');
    }
    void zip.finalize();
    return Readable.toWeb(output) as ReadableStream;
}

async function bandRecords(band: Band) {
    const [members, songs, venues, gigs] = await Promise.all([listMembers(band), listSongs(band), listVenues(band), listGigs(band)]);
    return {
        band: {
            name: band.name, handle: band.handle, about: band.about, genres: band.genres, city: band.city,
            publicEmail: band.publicEmail, links: band.links, visibility: band.visibility, created: band.creationDate,
        },
        songFiles: band.storage == BandStorage.HERD ? 'In songs/' : "On the band's own WebDAV server: not in this export",
        members,
        songs,
        venues,
        gigs,
    };
}
