import { describe, expect, it } from 'vitest';
import { openApi } from './openApi';

describe('openApi', () => {
    const spec = openApi() as { paths: Record<string, Record<string, unknown>>, components: { schemas: Record<string, unknown> } };

    it('describes each operation with its permission, params and schemas', () => {
        expect(spec.paths['/bands/{band}/songs/{song}'].patch).toMatchObject({
            security: [{ token: ['songbook.write'] }, { oauth2: ['songbook.write'] }],
            parameters: [{ name: 'band', in: 'path', required: true }, { name: 'song', in: 'path', required: true }],
            requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/SongChanges' } } } },
            responses: { 200: { content: { 'application/json': { schema: { $ref: '#/components/schemas/Song' } } } } },
        });
        expect(spec.paths['/openapi.json'].get).toMatchObject({ security: [] });
    });

    it('refers only to components it has', () => {
        for (const [, name] of JSON.stringify(spec).matchAll(/"#\/components\/schemas\/(\w+)"/g)) {
            expect(spec.components.schemas, name).toHaveProperty(name);
        }
    });
});
