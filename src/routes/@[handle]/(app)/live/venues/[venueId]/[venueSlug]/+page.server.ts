import { bandAppUrl, buildVenueUrl } from "$lib/urls";
import { authorize } from '$lib/server/http/access';
import { listGigs } from '$lib/server/bands/gigs';
import { findVenue } from '$lib/server/bands/venues';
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
