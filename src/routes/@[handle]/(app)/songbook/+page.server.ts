import { bandAppUrl } from "$lib/urls";
import { authorize } from "$lib/server/http/access";
import { listedSongsFolder, listSongs } from "$lib/server/files/songs";
import type { PageServerLoad } from "./$types";

export const load = (async ({ locals }) => {
  const { band } = authorize(locals.access, 'songbook.read');
  const [songs, songsFolder] = await Promise.all([listSongs(band), listedSongsFolder(band)]);
  return {
    // no `pageTitle`: the page renders its own, with actions
    breadcrumb: [{title: "Songbook", href: bandAppUrl(band.handle, "/songbook")}],
    songs,
    songsFolder,
  }
}) satisfies PageServerLoad;
