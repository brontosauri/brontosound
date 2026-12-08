import { fieldsOf, typeOf, type Field, type JsonSchema, type TypePart } from './jsonSchema';

// The OpenAPI spec (openApi.ts), as the docs page shows it: its operations, and the schemas they name

interface SpecOperation {
    summary: string;
    security: [{ token: string[] }, { oauth2: string[] }] | []; // either scheme, with the same permission; none: anyone may call it
    parameters: { name: string, in: 'path' | 'query', required: boolean, schema: JsonSchema }[];
    requestBody?: { content: SpecContent };
    responses: Record<string, { content?: SpecContent }>;
}

type SpecContent = Record<string, { schema?: JsonSchema }>;

export interface Spec {
    info: { version: string };
    paths: Record<string, Record<string, SpecOperation>>;
    components: { schemas: Record<string, JsonSchema & { description?: string }> };
}

/** What a request sends, or its response holds: a file, or JSON of a type, with its fields when written out here */
export type Content = { file: true } | { file: false, type: TypePart[], fields: Field[] };

export interface Operation {
    id: string;
    method: string;
    path: string;
    summary: string;
    permission: string | null; // null: no sign-in
    parameters: (Field & { in: string })[];
    body: Content | null;
    response: Content | null;
}

export function operationsOf(spec: Spec): Operation[] {
    return Object.entries(spec.paths).flatMap(([path, methods]) =>
        Object.entries(methods).map(([method, operation]) => operationOf(method.toUpperCase(), path, operation)));
}

export function schemasOf(spec: Spec) {
    return Object.entries(spec.components.schemas).map(([name, schema]) =>
        ({ name, description: schema.description ?? null, fields: fieldsOf(schema), type: typeOf(schema) }));
}

function operationOf(method: string, path: string, operation: SpecOperation): Operation {
    return {
        id: [method, ...path.split(/\W+/).filter(Boolean)].join('-'), // GET-bands-band-songs
        method,
        path,
        summary: operation.summary,
        permission: operation.security[0]?.token[0] ?? null,
        parameters: operation.parameters.map(({ name, in: location, required, schema }) =>
            ({ name, in: location, required, type: typeOf(schema), description: schema.description ?? null })),
        body: operation.requestBody ? contentOf(operation.requestBody.content) : null,
        response: operation.responses[200]?.content ? contentOf(operation.responses[200].content) : null,
    };
}

/** JSON, or a file in any other type. A named schema's fields are shown with it, under Schemas */
function contentOf(content: SpecContent): Content {
    const schema = content['application/json']?.schema;
    if (!schema) return { file: true };
    return { file: false, type: typeOf(schema), fields: schema.$ref ? [] : fieldsOf(schema) };
}
