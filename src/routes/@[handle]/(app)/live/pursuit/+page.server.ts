import { IN_PURSUIT } from "$lib/bands/gigs";
import { bandAppUrl } from "$lib/urls";
import { authorize } from "$lib/server/http/access";
import { listGigs } from "$lib/server/bands/gigs";
import type { PageServerLoad } from "./$types";

export const load = (async ({ locals }) => {
  const { band } = authorize(locals.access, 'live.read');

  return {
    pageTitle: "Gig pursuit",
    breadcrumb: [{title: "Gigs", href: bandAppUrl(band.handle, "/live")}, {title: "Gig pursuit", href: bandAppUrl(band.handle, "/live/pursuit")}],
    gigs: await listGigs(band, { status: IN_PURSUIT }),
  }
}) satisfies PageServerLoad;
