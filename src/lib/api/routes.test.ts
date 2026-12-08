import { describe, expect, it } from 'vitest';
import { API_ROOT } from '.';
import { routes } from './routes';

const handlers = import.meta.glob<Record<string, unknown>>('/src/routes/api/v1/**/+server.ts');

describe('route table', () => {
    it("has every route's operations, each handled by its endpoint(), and no others", async () => {
        const served: string[] = [];
        for (const [file, load] of Object.entries(handlers)) {
            const path = file.slice(`/src/routes${API_ROOT}`.length, -'/+server.ts'.length);
            for (const [method, handler] of Object.entries(await load())) {
                const key = `${method} ${path}`;
                expect(handler, key).toHaveProperty('operation', key);
                served.push(key);
            }
        }
        expect(served.sort()).toEqual(Object.keys(routes).sort());
    });
});
