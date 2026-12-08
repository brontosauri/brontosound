import { isHttpError, json, type RequestHandler } from '@sveltejs/kit';
import type { z } from 'zod';
import { parse } from '../../http/validation';

// /oauth/token and /oauth/revoke answer as OAuth has it (RFC 6749 §5): they take a form, answer JSON never cached, and
// their errors are `{ error, error_description }` with a 400

type OAuthErrorCode = 'invalid_request' | 'invalid_grant' | 'unsupported_grant_type';

export class OAuthError extends Error {
    constructor(readonly code: OAuthErrorCode, description: string) {
        super(description);
    }
}

const NOT_CACHED = { 'Cache-Control': 'no-store' };

/** The handler of an OAuth endpoint: `run` gets the form, parsed by `fields`, and returns the answer */
export function oauthEndpoint<S extends z.ZodType>(fields: S, run: (fields: z.output<S>) => Promise<object>): RequestHandler {
    return async ({ request }) => {
        try {
            const answer = await run(parseForm(fields, await formOf(request)));
            return json(answer, { headers: NOT_CACHED });
        } catch (e) {
            if (!(e instanceof OAuthError)) throw e;
            return json({ error: e.code, error_description: e.message }, { status: 400, headers: NOT_CACHED });
        }
    };
}

async function formOf(request: Request): Promise<Record<string, FormDataEntryValue>> {
    if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) {
        throw new OAuthError('invalid_request', 'Send the form as application/x-www-form-urlencoded');
    }
    return Object.fromEntries(await request.formData());
}

function parseForm<S extends z.ZodType>(fields: S, form: Record<string, FormDataEntryValue>): z.output<S> {
    try {
        return parse(fields, form);
    } catch (e) {
        if (isHttpError(e, 400)) throw new OAuthError('invalid_request', e.body.message);
        throw e;
    }
}
