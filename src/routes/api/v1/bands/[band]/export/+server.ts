import { download, endpoint } from '$lib/server/http/endpoint';
import { bandExport } from '$lib/server/bands/bandExport';

export const GET = endpoint('GET /bands/[band]/export', async ({ access: { band } }) => {
    const today = new Date().toISOString().slice(0, 10);
    return download(await bandExport(band), `${band.handle}-${today}.zip`);
});
