import { bandAppUrl, buildGigUrl, buildVenueUrl } from "$lib/urls";
import { authorize } from '$lib/server/http/access';
import { findGig } from '$lib/server/bands/gigs';
import type { PageServerLoad } from './$types';

export const load = (async ({ params, locals }) => {
  const { band } = authorize(locals.access, 'live.read');
  const gig = await findGig(band, Number(params.gigId));

  return {
    pageTitle: "Gig: " + gig.name,
    breadcrumb: [
      {title: "Gigs", href: bandAppUrl(band.handle, "/live")},
      {title: "Venues", href: bandAppUrl(band.handle, "/live/venues")},
      {title: gig.venue.name, href: buildVenueUrl(band.handle, gig.venue)},
      {title: `Gig: ${gig.name}`, href: buildGigUrl(band.handle, gig)},
    ],
    gig,
  }
}) satisfies PageServerLoad;
