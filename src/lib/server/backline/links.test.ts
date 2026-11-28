import { describe, expect, it, vi } from 'vitest';

vi.mock('$lib/db', () => ({ default: { getRepository: async () => ({ create: (x: object) => x, save: async () => {} }) } }));
vi.mock('$lib/server/bands', () => ({ listMemberships: async () => [] }));

const { claimLink, confirmLink, linkRequestState, newLinkRequest } = await import('./links');

describe('a link request', () => {
    it('gives the token once, only after the user confirms', async () => {
        const request = newLinkRequest();
        expect(await claimLink(request)).toBeNull();
        expect(confirmLink(request, 7)).toBe(true);
        expect(confirmLink(request, 8)).toBe(false);
        expect(linkRequestState(request)).toBe('confirmed');
        expect(await claimLink(request)).toMatch(/.+/);
        expect(linkRequestState(request)).toBe('linked');
        expect(await claimLink(request)).toBeNull();
    });

    it('is unknown unless this herd made it', () => {
        expect(linkRequestState('0'.repeat(32))).toBeNull();
        expect(confirmLink('0'.repeat(32), 7)).toBe(false);
    });
});
