import { error } from '@sveltejs/kit';
import { z } from 'zod';

// What a request sent, parsed by its zod schema: an endpoint's params, query and body (endpoint.ts), a form's fields
// (forms.ts)

const zodMessage = z.locales.en().localeError;

/** The value, parsed; else a 400 with the first problem: a schema's own message as it is, zod's after the field's name */
export function parse<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
    const result = schema.safeParse(value, { error: namedByField });
    if (!result.success) error(400, result.error.issues[0].message);
    return result.data;
}

/** Called for the problems a schema has no message of its own for */
function namedByField(issue: z.core.$ZodRawIssue): string {
    const message = zodMessage(issue);
    const text = typeof message == 'string' ? message : message?.message ?? 'Invalid input';
    return issue.path?.length ? `${issue.path.join('.')}: ${text}` : text;
}
