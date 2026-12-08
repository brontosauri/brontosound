import { z } from 'zod';

// Fields of the API's schemas (src/lib/api) and form actions' (src/lib/server/http/forms.ts)

/** A row's id, as a path or a form sends it */
export const Id = z.coerce.number().int().positive();

export const Email = z.string().trim().regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Not an email address');

/** The address of a web page */
export const WebLink = z.string().trim().regex(/^https?:\/\/[^/]/i, 'Web addresses start with https://');

const HANDLE = /^[a-z0-9][a-z0-9._-]{0,28}[a-z0-9]$/;

/** A user's or band's handle, given with or without its @, in any case: `lucia`, `the-ammonites` */
export const Handle = z.string()
    .trim()
    .toLowerCase()
    .overwrite(handle => handle.replace(/^@/, ''))
    .regex(HANDLE, 'A handle has 2 to 30 letters, digits, dots, hyphens or underscores, and starts and ends with a letter or digit');

export const BandName = z.string().trim().min(1, 'The band needs a name').max(100, "A band's name can be 100 characters at most");

/** A form's checkbox: sent only when ticked */
export const Checkbox = z.unknown().optional().transform(value => value !== undefined);

/** A form field that may be left blank: then undefined */
export function optional<S extends z.ZodType>(schema: S) {
    return z.preprocess(value => value === '' ? undefined : value, schema.optional());
}
