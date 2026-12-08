import { describe, expect, it } from 'vitest';
import { isHttpError } from '@sveltejs/kit';
import { findClient, isClientIdUrl, isLoopback, sameRedirect } from './clients';

const refusal = (clientId: string, redirectUri: string) => findClient(clientId, redirectUri).then(() => null, e => isHttpError(e) ? e.status : e);

describe("apps' redirects", () => {
    it('go to the loopback address, at any port, for an app on the device', async () => {
        expect(isLoopback('http://127.0.0.1:51234/callback')).toBe(true);
        expect(await findClient('backline', 'http://127.0.0.1:8080/')).toEqual({ id: 'backline', name: 'backline', site: null });
        for (const uri of ['https://127.0.0.1/', 'http://localhost:8080/', 'http://127.0.0.1.evil.example/', 'http://user@127.0.0.1/', 'http://127.0.0.1/#x', 'nonsense']) {
            expect(isLoopback(uri), uri).toBe(false);
            expect(await refusal('backline', uri), uri).toBe(400);
        }
    });

    it("are the metadata document's own, but for a loopback address's port", () => {
        expect(sameRedirect('https://app.example/cb', 'https://app.example/cb')).toBe(true);
        expect(sameRedirect('https://app.example/cb', 'https://app.example/cb?x=1')).toBe(false);
        expect(sameRedirect('https://app.example/cb', 'https://app.example:8443/cb')).toBe(false);
        expect(sameRedirect('http://127.0.0.1/cb', 'http://127.0.0.1:40123/cb')).toBe(true);
        expect(sameRedirect('http://127.0.0.1:1234/cb', 'http://127.0.0.1:40123/other')).toBe(false);
    });
});

describe("apps' metadata documents", () => {
    it('are https addresses with a path, as written', () => {
        expect(isClientIdUrl('https://app.example/oauth/client.json')).toBe(true);
        for (const id of ['http://app.example/client.json', 'https://app.example', 'https://app.example/', 'https://app.example/a/../client.json', 'https://u:p@app.example/c', 'https://app.example/c#f', 'https://APP.example/c']) {
            expect(isClientIdUrl(id), id).toBe(false);
        }
    });

    it("aren't fetched from the herd's own network", async () => {
        expect(await refusal('https://127.0.0.1/client.json', 'http://127.0.0.1:1234/')).toBe(400);
        expect(await refusal('https://localhost/client.json', 'http://127.0.0.1:1234/')).toBe(400);
        expect(await refusal('https://[::1]/client.json', 'http://127.0.0.1:1234/')).toBe(400);
    });
});
