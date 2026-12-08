import { fail, isHttpError, type ActionFailure, type RequestEvent } from '@sveltejs/kit';
import { z } from 'zod';
import type { Permission } from '$lib/auth/permissions';
import { authorize, type Access, type Granted } from './access';
import { parse } from './validation';

// A page's form action, as endpoint() is an API operation: it gets the caller, granted `permission`, and the form's
// fields, parsed by its zod schema. What it refuses (an HttpError: a field, a missing row, a conflict) reaches the page
// as `fail(status, { error })`, or under the key a page with several forms gives.

export const NoFields = z.object({});

/** Every field as sent, for an action that builds its schema for the request, and parse()s them with it */
export const AllFields = z.looseObject({});

export interface FormInput<P extends Permission | 'public', S extends z.ZodType<object>> {
    access: P extends Permission ? Granted<P> : Access;
    fields: z.output<S>;
    event: RequestEvent;
}

export function formAction<P extends Permission | 'public', S extends z.ZodType<object>, T, K extends string = 'error'>(
    permission: P,
    fields: S,
    run: (input: FormInput<P, S>) => Promise<T>,
    errorKey = 'error' as K,
): (event: RequestEvent) => Promise<T | ActionFailure<Record<K, string>>> {
    return async event => {
        const access = permission == 'public' ? event.locals.access : authorize(event.locals.access, permission as Permission);
        try {
            const form = Object.fromEntries(await event.request.formData());
            return await run({ access, fields: parse(fields, form), event } as FormInput<P, S>);
        } catch (e) {
            if (isHttpError(e)) return fail(e.status, { [errorKey]: e.body.message } as Record<K, string>);
            throw e;
        }
    };
}
