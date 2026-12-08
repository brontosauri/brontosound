import { bandAppUrl } from "$lib/misc";
import { liveBackline } from "$lib/server/backline/liveSession";
import { authorize } from "$lib/server/access";
import type { PageServerLoad } from "./$types";

export const load = (({ locals, depends }) => {
  const { band } = authorize(locals.access, 'band.read');
  depends('backline:live'); // asked again every few seconds
  const live = liveBackline(band.id);
  return {
    pageTitle: "Backline",
    breadcrumb: [{ title: "Backline", href: bandAppUrl(band.handle, "/backline") }],
    live: live && { by: live.by, since: live.since, public: live.public, joined: live.joined },
  };
}) satisfies PageServerLoad;
