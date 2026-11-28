import { bandAppUrl } from "$lib/misc";
import { liveBackline } from "$lib/server/backline/liveSession";
import { requireBandPermission } from "$lib/server/session";
import type { PageServerLoad } from "./$types";

export const load = (({ locals, depends }) => {
  const { band } = requireBandPermission(locals, 'band.read');
  depends('backline:live'); // asked again every few seconds
  const live = liveBackline(band.id);
  return {
    pageTitle: "Backline",
    breadcrumb: [{ title: "Backline", href: bandAppUrl(band.handle, "/backline") }],
    live: live && { by: live.by, since: live.since, public: live.public, joined: live.joined },
  };
}) satisfies PageServerLoad;
