// The OpenAPI spec's JSON Schemas, to read: a type written out as in TypeScript, an object as its fields

export interface JsonSchema {
    $ref?: string;
    type?: string | string[];
    format?: string;
    enum?: unknown[];
    const?: unknown;
    anyOf?: JsonSchema[];
    oneOf?: JsonSchema[];
    items?: JsonSchema;
    properties?: Record<string, JsonSchema>;
    required?: string[];
    additionalProperties?: JsonSchema | boolean;
    description?: string;
    default?: unknown;
}

/** A type's text, and the named schemas in it, to link */
export type TypePart = string | { ref: string };

export interface Field {
    name: string;
    required: boolean;
    type: TypePart[];
    description: string | null;
}

/** The name of the component a `$ref` points to */
export const refName = (ref: string) => ref.slice(ref.lastIndexOf('/') + 1);

export function typeOf(schema: JsonSchema): TypePart[] {
    if (schema.$ref) return [{ ref: refName(schema.$ref) }];
    const choices = schema.anyOf ?? schema.oneOf;
    if (choices) return union(choices.map(typeOf));
    if (schema.enum) return [schema.enum.map(value => JSON.stringify(value)).join(' | ')];
    if (schema.const !== undefined) return [JSON.stringify(schema.const)];
    if (Array.isArray(schema.type)) return union(schema.type.map(type => typeOf({ ...schema, type })));
    if (schema.type == 'array') return listOf(typeOf(schema.items ?? {}));
    if (schema.type == 'object') return objectOf(schema);
    if (schema.type == 'string') return [schema.format ?? 'string'];
    return [schema.type ?? 'any'];
}

/** An object's fields, in order; none for other schemas */
export function fieldsOf(schema: JsonSchema): Field[] {
    return Object.entries(schema.properties ?? {}).map(([name, property]) => ({
        name,
        required: schema.required?.includes(name) ?? false,
        type: typeOf(property),
        description: property.description ?? null,
    }));
}

function union(types: TypePart[][]): TypePart[] {
    return types.flatMap((type, i) => i ? [' | ', ...type] : type);
}

function listOf(item: TypePart[]): TypePart[] {
    const isUnion = item.some(part => typeof part == 'string' && part.includes(' | '));
    return isUnion ? ['(', ...item, ')[]'] : [...item, '[]'];
}

/** Written out inline: `{ id: integer, name?: string }` */
function objectOf(schema: JsonSchema): TypePart[] {
    const fields = fieldsOf(schema);
    if (!fields.length) return ['object'];
    const written = fields.map(({ name, required, type }) => [`${name}${required ? '' : '?'}: `, ...type]);
    return ['{ ', ...written.flatMap((field, i) => i ? [', ', ...field] : field), ' }'];
}
