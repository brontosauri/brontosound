import TypeOrm from "$lib/db";
import { LiveGigStatus } from "$lib/dbEntities/live";
import { SongTag } from "$lib/dbEntities/song";
import { IN_PURSUIT } from "$lib/live";
import { buildGigUrl } from "$lib/misc";
import { authorize } from "$lib/server/access";
import { countGigs, listGigs } from "$lib/server/gigs";
import { listedSongsFolder, listSongs } from "$lib/server/songs";
import { countVenues } from "$lib/server/venues";
import { reconcileSongs } from "$lib/songbook";
import type { PageServerLoad } from "./$types";

export const load = (async ({ locals }) => {
  const { band } = authorize(locals.access, 'band.read');
  const ofBand = { band: { id: band.id } };
  const db = await TypeOrm.getDb();
  const [songs, songsFolder, tagCount, venueCount, pursuitCount, confirmedGigs] = await Promise.all([
    listSongs(band),
    listedSongsFolder(band),
    db.getRepository(SongTag).countBy(ofBand),
    countVenues(band),
    countGigs(band, IN_PURSUIT),
    listGigs(band, { status: [LiveGigStatus.CONFIRMED] }),
  ]);

  const { existing, newFolders } = reconcileSongs(songs, songsFolder.folders);
  // ISO dates sort as text
  const addedDates = existing.map(song => song.added).sort();
  const lastAdded = addedDates.at(-1) ?? null;
  const now = new Date().toISOString();
  const upcomingGigs = confirmedGigs.filter(gig => gig.date >= now);
  const nextGig = upcomingGigs[0];

  return {
    pageTitle: "Dashboard",
    breadcrumb: [],
    songbook: { songCount: existing.length, tagCount, lastAdded, newSongCount: newFolders.length },
    live: {
      venueCount,
      pursuitCount,
      upcomingGigCount: upcomingGigs.length,
      nextGig: nextGig && { venueName: nextGig.venue.name, date: nextGig.date, url: buildGigUrl(band.handle, nextGig) },
    },
  };
}) satisfies PageServerLoad;
