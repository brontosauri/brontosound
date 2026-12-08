import { bandAppUrl } from "$lib/misc";
import { authorize } from "$lib/server/access";
import { listVenues } from "$lib/server/venues";
import type { PageServerLoad } from "./$types";

export const load = (async ({ locals }) => {
  const { band } = authorize(locals.access, 'live.read');

  return {
    pageTitle: "Venues",
    breadcrumb: [{title: "Gigs", href: bandAppUrl(band.handle, "/live")}, {title: "Venues", href: bandAppUrl(band.handle, "/live/venues")}],
    venues: await listVenues(band),
  }
}) satisfies PageServerLoad;
