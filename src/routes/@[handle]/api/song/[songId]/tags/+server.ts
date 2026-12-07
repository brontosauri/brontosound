import TypeOrm from '$lib/db';
import type { Band } from '$lib/dbEntities/band';
import { Song, SongTag } from '$lib/dbEntities/song';
import { requireBandPermission } from '$lib/server/session';
import { list, text } from '$lib/server/input';
import { findStoredSong } from '$lib/server/songFolder';
import { error, json, type RequestHandler } from '@sveltejs/kit';
import { In } from 'typeorm';

export interface PostTagsRequest {
    tags: string[]
}

/** Set the song's tags, by name */
export const POST = (async ({ request, params, locals }) => {
    const { band } = requireBandPermission(locals, 'songbook.write');
    const song = await findStoredSong(band, params.songId);
    const names = [...new Set(list((await request.json() as PostTagsRequest).tags, 'tags').map(name => text(name, 'tag').trim()).filter(Boolean))];
    const tags = names.length ? await bandTags(band, names) : [];
    if (tags.length != names.length) error(500, `Couldn't create the tags: ${missing(names, tags).join(', ')}`);
    await (await TypeOrm.getRepository(Song)).save({ id: song.id, tags });
    return json({ tags: tags.map(tag => tag.name) });
}) satisfies RequestHandler;

/** The band's tags with these names, created if new */
async function bandTags(band: Band, names: string[]): Promise<SongTag[]> {
    const tags = await TypeOrm.getRepository(SongTag);
    const rows = names.map(name => ({ name, band: { id: band.id } }));
    // orIgnore: tags the band already has. updateEntity(false): TypeORM would guess ids for ignored rows too
    await tags.createQueryBuilder().insert().values(rows).orIgnore().updateEntity(false).execute();
    const found = await tags.findBy({ band: { id: band.id }, name: In(names) });
    return names.map(name => found.find(tag => tag.name == name)).filter(tag => tag !== undefined);
}

function missing(names: string[], tags: SongTag[]): string[] {
    return names.filter(name => !tags.some(tag => tag.name == name));
}
