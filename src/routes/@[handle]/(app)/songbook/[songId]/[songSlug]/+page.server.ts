import type { SongFile } from "$lib/api/songbook";
import { listSongFiles } from "$lib/server/files/songFolder";
import { soundfontChoice } from "$lib/server/files/soundfonts";
import { authorize } from "$lib/server/http/access";
import type { PageServerLoad } from "./$types";

export const load = (async ({ params, locals }) => {
  const { user, band } = authorize(locals.access, 'songbook.read');

  // The page still opens when storage can't be read, and says so
  let rootFiles: SongFile[] = [];
  let folderError: string | null = null;
  try {
    rootFiles = await listSongFiles(band, Number(params.songId), '');
  } catch (e) {
    const err = e as { body?: { message?: string }, message?: string };
    folderError = err.body?.message ?? err.message ?? String(e);
  }

  return {
    pageTitle: null, // the page renders its own title, with tags and actions
    rootFiles,
    folderError,
    soundfonts: await soundfontChoice(user),
  };
}) satisfies PageServerLoad;
