import { error } from '@sveltejs/kit';
import { z } from 'zod';
import TypeOrm from '$lib/db';
import { Band } from '$lib/db/entities/band';
import { User } from '$lib/db/entities/user';
import { QUOTA_KEYS, QUOTAS, type Limits, type QuotaKey, type QuotaOverride, type QuotaOverrides } from '$lib/herd/quotas';
import { Handle, Id } from '$lib/schemas';
import { saveHerdSettings } from './herdSettings';

// What herd admins change of the quotas (/admin/quotas): the herd's defaults, and overrides for a person or band

const Quota = z.string().refine((key): key is QuotaKey => QUOTA_KEYS.includes(key as QuotaKey), 'No such quota');

const NO_LIMIT = 'NoLimit';

/** A limit in a form (LimitField.svelte): a whole number, or null with its "no limit" box ticked (see withNoLimits) */
const Limit = (label: string) => z.string()
    .regex(/^\d+$/, `${label}: a whole number, 0 or more, or no limit`)
    .transform(Number)
    .nullable();

/** The form's fields, where each `<field>NoLimit` ticked makes `<field>` null */
function withNoLimits<S extends z.ZodType>(schema: S) {
    return z.preprocess(form => {
        const values = { ...form as Record<string, unknown> };
        const ticked = Object.keys(values).filter(key => key.endsWith(NO_LIMIT));
        for (const key of ticked) values[key.slice(0, -NO_LIMIT.length)] = null;
        return values;
    }, schema);
}

/** The herd's defaults, one limit per quota */
export const DefaultsForm = withNoLimits(z.object(Object.fromEntries(QUOTA_KEYS.map(key => [key, Limit(QUOTAS[key].label)]))));

/** An override of quota `key` for the person or band at `handle` */
export const OverrideForm = withNoLimits(z.object({
    key: Quota,
    handle: Handle,
    limit: Limit('New limit'),
    reason: z.string().trim().max(500),
}));

/** Which override goes: whose, and of which quota */
export const OverrideKey = z.object({ kind: z.enum(['user', 'band']), id: Id, key: Quota });

export interface OverrideRow {
    kind: 'user' | 'band';
    id: number;
    name: string;
    handle: string | null;
    key: QuotaKey;
    override: QuotaOverride;
}

const repository = (kind: 'user' | 'band') => TypeOrm.getRepository<User | Band>(kind == 'user' ? User : Band);

export async function listOverrides(): Promise<OverrideRow[]> {
    const db = await TypeOrm.getDb();
    const users = await db.getRepository(User).createQueryBuilder('user')
        .addSelect('user.quotaOverrides')
        .where('user.removedDate IS NULL')
        .getMany();
    const bands = await db.getRepository(Band).find();
    const owners = [
        ...users.map(user => ({ kind: 'user' as const, owner: user })),
        ...bands.map(band => ({ kind: 'band' as const, owner: band })),
    ];
    return owners.flatMap(({ kind, owner }) => {
        const overrides = Object.entries(owner.quotaOverrides ?? {});
        return overrides.map(([key, override]) => (
            { kind, id: owner.id, name: owner.name, handle: owner.handle, key: key as QuotaKey, override: override! }
        ));
    });
}

export async function saveDefaults(quotas: z.output<typeof DefaultsForm>): Promise<void> {
    await saveHerdSettings({ quotas: quotas as Limits });
}

export async function setOverride({ key, handle, limit, reason }: z.output<typeof OverrideForm>, by: User): Promise<void> {
    const kind = QUOTAS[key].for;
    const owners = await repository(kind);
    const owner = await owners.createQueryBuilder('owner').addSelect('owner.quotaOverrides')
        .where('owner.handle = :handle', { handle }).getOne();
    if (!owner) {
        const whose = kind == 'user' ? 'people' : 'bands';
        error(404, `No ${kind} has the handle @${handle}: "${QUOTAS[key].label}" is for ${whose}`);
    }
    const override: QuotaOverride = { limit, reason, setBy: by.name, date: new Date().toISOString() };
    await owners.update(owner.id, { quotaOverrides: { ...owner.quotaOverrides, [key]: override } });
}

export async function removeOverride({ kind, id, key }: z.output<typeof OverrideKey>): Promise<void> {
    const owners = await repository(kind);
    const owner = await owners.createQueryBuilder('owner')
        .addSelect('owner.quotaOverrides')
        .where('owner.id = :id', { id })
        .getOne();
    if (!owner) error(404, 'Not found');
    const overrides: QuotaOverrides = { ...owner.quotaOverrides };
    delete overrides[key];
    await owners.update(id, { quotaOverrides: overrides });
}
