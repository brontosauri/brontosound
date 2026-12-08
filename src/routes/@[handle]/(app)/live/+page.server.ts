import { IN_PURSUIT } from "$lib/live";
import { bandAppUrl } from "$lib/misc";
import { authorize } from "$lib/server/access";
import { countGigs } from "$lib/server/gigs";
import { countVenues } from "$lib/server/venues";
import type { PageServerLoad } from "./$types";

export const load = (async ({ locals }) => {
  const { band } = authorize(locals.access, 'live.read');
  const [venueCount, pursuitCount] = await Promise.all([countVenues(band), countGigs(band, IN_PURSUIT)]);

  return {
    pageTitle: "Gigs",
    breadcrumb: [{title: "Gigs", href: bandAppUrl(band.handle, "/live")}],
    venueCount,
    pursuitCount,
  }
}) satisfies PageServerLoad;
