import { describe, expect, it } from 'vitest';
import { error, type RequestEvent } from '@sveltejs/kit';
import { z } from 'zod';
import type { Permission } from '$lib/auth/permissions';
import { Checkbox, Id } from '$lib/schemas';
import { formAction } from './forms';

const access = { user: { id: 1 }, band: { id: 7 }, membership: { id: 3 }, permissions: new Set<Permission>(['members.manage']) };

/** A form posted with these fields, as the hook leaves it */
function event(fields: Record<string, string>): RequestEvent {
    const body = new FormData();
    Object.entries(fields).forEach(([name, value]) => body.set(name, value));
    return { request: new Request('http://localhost/', { method: 'POST', body }), locals: { access } } as unknown as RequestEvent;
}

describe('formAction', () => {
    const Fields = z.object({ member: Id, kept: Checkbox });
    const action = formAction('members.manage', Fields, async ({ access, fields }) => ({ band: access.band.id, ...fields }));

    it('hands the action its fields, parsed', async () => {
        expect(await action(event({ member: '4', kept: 'on' }))).toEqual({ band: 7, member: 4, kept: true });
        expect(await action(event({ member: '4' }))).toEqual({ band: 7, member: 4, kept: false });
    });

    it('hands the page what it refuses, as a message', async () => {
        expect(await action(event({ member: 'four' }))).toMatchObject({ status: 400, data: { error: expect.stringMatching(/^member: /) } });
        const conflict = formAction('members.manage', Fields, async () => error(409, 'Taken'), 'inviteError');
        expect(await conflict(event({ member: '4' }))).toMatchObject({ status: 409, data: { inviteError: 'Taken' } });
    });

    it('refuses who lacks the permission before reading the form', async () => {
        const admin = formAction('herd.admin', Fields, async () => 'done');
        await expect(admin(event({ member: 'four' }))).rejects.toMatchObject({ status: 403 });
    });
});
