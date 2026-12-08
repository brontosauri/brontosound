import TypeOrm from "$lib/db";
import { LiveGigStatus } from "$lib/db/entities/live";
import { SongTag } from "$lib/db/entities/song";
import { IN_PURSUIT } from "$lib/bands/gigs";
import { buildGigUrl } from "$lib/urls";
import { authorize } from "$lib/server/http/access";
import { countGigs, listGigs } from "$lib/server/bands/gigs";
import { listedSongsFolder, listSongs } from "$lib/server/files/songs";
import { countVenues } from "$lib/server/bands/venues";
import { reconcileSongs } from "$lib/files/songs";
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
