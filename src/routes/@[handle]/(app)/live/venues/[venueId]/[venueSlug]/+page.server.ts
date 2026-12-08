import { bandAppUrl, buildVenueUrl } from "$lib/misc";
import { authorize } from '$lib/server/access';
import { listGigs } from '$lib/server/gigs';
import { findVenue } from '$lib/server/venues';
import type { PageServerLoad } from './$types';

export const load = (async ({ params, locals }) => {
  const { band } = authorize(locals.access, 'live.read');
  const venue = await findVenue(band, Number(params.venueId));
  const gigs = await listGigs(band, { venue: venue.id });

  return {
    pageTitle: "Venue: " + venue.name,
    breadcrumb: [
      {title: "Gigs", href: bandAppUrl(band.handle, "/live")},
      {title: "Venues", href: bandAppUrl(band.handle, "/live/venues")},
      {title: venue.name, href: buildVenueUrl(band.handle, venue)},
    ],
    venue,
    gigs,
  }
}) satisfies PageServerLoad;
