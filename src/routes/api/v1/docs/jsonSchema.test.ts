import { describe, expect, it } from 'vitest';
import { fieldsOf, typeOf } from './jsonSchema';

const text = (schema: object) => typeOf(schema).map(part => typeof part == 'string' ? part : `<${part.ref}>`).join('');

describe('JSON Schemas, to read', () => {
    it('write types out as in TypeScript, linking named schemas', () => {
        expect(text({ $ref: '#/components/schemas/Song' })).toBe('<Song>');
        expect(text({ anyOf: [{ $ref: '#/components/schemas/Money' }, { type: 'null' }] })).toBe('<Money> | null');
        expect(text({ type: 'array', items: { $ref: '#/components/schemas/Gig' } })).toBe('<Gig>[]');
        expect(text({ type: 'array', items: { type: 'string', enum: ['a', 'b'] } })).toBe('("a" | "b")[]');
        expect(text({ type: 'string', format: 'date-time' })).toBe('date-time');
        expect(text({ type: ['string', 'null'] })).toBe('string | null');
        expect(text({ type: 'object', properties: { id: { type: 'integer' }, name: { type: 'string' } }, required: ['id'] }))
            .toBe('{ id: integer, name?: string }');
        expect(text({})).toBe('any');
    });

    it("list an object's fields", () => {
        const fields = fieldsOf({ type: 'object', properties: { title: { type: 'string', description: 'Its name' } }, required: ['title'] });
        expect(fields).toEqual([{ name: 'title', required: true, type: ['string'], description: 'Its name' }]);
        expect(fieldsOf({ type: 'string' })).toEqual([]);
    });
});
