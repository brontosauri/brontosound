import { download, endpoint } from '$lib/server/endpoint';
import { personalData } from '$lib/server/personalData';

export const GET = endpoint('GET /me/export', async ({ access: { user } }) =>
    download(JSON.stringify(await personalData(user.id), null, 2), `${user.handle ?? 'your'}-data.json`));
