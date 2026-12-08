import { describe, expect, it } from 'vitest';
import { Handle } from './schemas';

describe('handles', () => {
    it('are lowercase letters, digits and inner dots, hyphens and underscores, 2 to 30 of them', () => {
        expect(Handle.parse('the-ammonites')).toBe('the-ammonites');
        expect(Handle.parse('lucia.rossi')).toBe('lucia.rossi');
        expect(Handle.parse('the_ammonites')).toBe('the_ammonites');
        expect(Handle.parse(' @Lucia ')).toBe('lucia');
        expect(Handle.parse('b2')).toBe('b2');
        for (const value of ['a', '-band', 'band-', '.band', 'band_', 'tar pit', 'x'.repeat(31), 'band/..', '', 7, null]) {
            expect(Handle.safeParse(value).success).toBe(false);
        }
    });
});
