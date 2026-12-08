import TypeOrm from "$lib/db";
import { SongTag } from "$lib/db/entities/song";
import { bandAppUrl } from "$lib/urls";
import { authorize } from "$lib/server/http/access";
import { songsFolderOf } from "$lib/server/files/bandStorage";
import { findSong } from "$lib/server/files/songs";
import type { LayoutServerLoad } from "./$types";

export const load = (async ({ params, locals }) => {
  const { band } = authorize(locals.access, 'songbook.read');
  const song = await findSong(band, Number(params.songId));
  const allTags = await (await TypeOrm.getRepository(SongTag)).findBy({ band: { id: band.id } });

  const songbook = bandAppUrl(band.handle, "/songbook");
  return {
    pageTitle: `Song: ${song.title}`,
    breadcrumb: [
        {title: "Songbook", href: songbook},
        {title: song.title, href: `${songbook}/${params.songId}/${params.songSlug}`},
    ],
    song,
    songsFolder: songsFolderOf(band),
    allTags: allTags.map((v) => v.name),
  }
}) satisfies LayoutServerLoad;
