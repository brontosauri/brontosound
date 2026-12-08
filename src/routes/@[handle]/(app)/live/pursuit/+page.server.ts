import { IN_PURSUIT } from "$lib/live";
import { bandAppUrl } from "$lib/misc";
import { authorize } from "$lib/server/access";
import { listGigs } from "$lib/server/gigs";
import type { PageServerLoad } from "./$types";

export const load = (async ({ locals }) => {
  const { band } = authorize(locals.access, 'live.read');

  return {
    pageTitle: "Gig pursuit",
    breadcrumb: [{title: "Gigs", href: bandAppUrl(band.handle, "/live")}, {title: "Gig pursuit", href: bandAppUrl(band.handle, "/live/pursuit")}],
    gigs: await listGigs(band, { status: IN_PURSUIT }),
  }
}) satisfies PageServerLoad;
