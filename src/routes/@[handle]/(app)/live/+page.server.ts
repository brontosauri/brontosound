import { IN_PURSUIT } from "$lib/bands/gigs";
import { bandAppUrl } from "$lib/urls";
import { authorize } from "$lib/server/http/access";
import { countGigs } from "$lib/server/bands/gigs";
import { countVenues } from "$lib/server/bands/venues";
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
