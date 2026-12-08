import type { z } from 'zod';
import type { OperationKey, Routes } from './routes';

// The API from the browser, typed by its route table (routes.ts)

export const API_ROOT = '/api/v1';

type Schema<K extends OperationKey, Part extends string> = Routes[K] extends { [P in Part]: infer S extends z.ZodType } ? S : never;

/** The parts an operation has; the ones that may be empty are optional */
type Parts<T> =
    & { [P in keyof T as [T[P]] extends [never] ? never : Record<string, never> extends T[P] ? never : P]: T[P] }
    & { [P in keyof T as [T[P]] extends [never] ? never : Record<string, never> extends T[P] ? P : never]?: T[P] };

/** Where an operation is: the path's params as values (the server reads them back from the path), and the query */
type Where<K extends OperationKey> = Parts<{ params: z.output<Schema<K, 'params'>>, query: z.input<Schema<K, 'query'>> }>;

/** What a call sends: a JSON body, or a file */
type What<K extends OperationKey> = Parts<{ body: z.input<Schema<K, 'body'>>, file: Routes[K] extends { body: 'file' } ? BodyInit : never }>;

export type ApiRequest<K extends OperationKey> = Where<K> & What<K>;

export type ApiResponse<K extends OperationKey> =
    Routes[K] extends { response: 'file' } ? Response : [Schema<K, 'response'>] extends [never] ? void : z.output<Schema<K, 'response'>>;

/** The argument, which may be left out when it may be empty */
type Args<T> = Record<string, never> extends T ? [request?: T] : [request: T];

type Sent = { params?: Record<string, unknown>, query?: Record<string, unknown>, body?: unknown, file?: BodyInit };

/** Call an operation: its JSON response, or a file's Response; else an error with the API's message */
export async function api<K extends OperationKey>(key: K, ...[request]: Args<ApiRequest<K>>): Promise<ApiResponse<K>> {
    const { body, file, ...where } = (request ?? {}) as Sent;
    const response = await fetch(urlOf(key, where), {
        method: key.slice(0, key.indexOf(' ')),
        ...(body !== undefined && { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }),
        ...(file !== undefined && { body: file, headers: { 'Content-Type': 'application/octet-stream' } }),
    });
    if (!response.ok) throw new Error((await response.json().catch(() => null))?.message ?? response.statusText);
    if (response.status == 204) return undefined as ApiResponse<K>;
    return (response.headers.get('Content-Type')?.startsWith('application/json') ? await response.json() : response) as ApiResponse<K>;
}

/** Where an operation is: its path, with the params in it, and its query */
export function apiUrl<K extends OperationKey>(key: K, ...[where]: Args<Where<K>>): string {
    return urlOf(key, (where ?? {}) as Sent);
}

function urlOf(key: string, { params = {}, query = {} }: Sent): string {
    const route = key.slice(key.indexOf(' ') + 1);
    const path = route.replace(/\[(\.\.\.)?(\w+)\]/g, (_, rest: string | undefined, name: string) => {
        const value = String(params[name]);
        if (rest) return value.split('/').map(encodeURIComponent).join('/'); // `[...path]` keeps its slashes
        return encodeURIComponent(value);
    });
    const given = Object.entries(query).filter(([, value]) => value !== undefined);
    const search = new URLSearchParams(given.map(([name, value]) => [name, String(value)]));
    const queryString = search.size ? `?${search}` : '';
    return `${API_ROOT}${path}${queryString}`;
}
