import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../herdSettings', () => ({ herdSettings: () => ({ backlineStunServers: ['stun:stun.example:3478'] }) }));

import { admitGuest, announce, clientFor, dropHost, dropHostOf, hostFor, join, liveBackline, mayEnter, toClients, toHost } from './liveSession';
import { Mailbox } from './mailbox';

const BAND = 1, OTHER_BAND = 2;
const backline = { band: BAND, instance: 'a', tokenHash: 'hash', user: 1, by: 'Anna', public: true, pin: '123456', page: '<p>remote</p>' };
const otherBackline = { band: OTHER_BAND, instance: 'z', tokenHash: 'other', user: 2, by: 'Zoe', public: true, pin: '999999', page: '<p>other</p>' };

describe('mailbox', () => {
    it('keeps messages until a later pull confirms them', async () => {
        const box = new Mailbox<string>();
        box.push('one');
        box.push('two');
        expect(await box.pull(0)).toEqual({ next: 2, items: ['one', 'two'] });
        expect(await box.pull(1)).toEqual({ next: 2, items: ['two'] });
    });

    it('answers a waiting pull as soon as a message arrives', async () => {
        const box = new Mailbox<string>();
        const pull = box.pull(0);
        box.push('late');
        expect(await pull).toEqual({ next: 1, items: ['late'] });
    });
});

describe('live session', () => {
    beforeEach(() => ['hash', 'other'].forEach(dropHost));

    it('is live once a Backline announces, with the page it sent', () => {
        expect(liveBackline(BAND)).toBeNull();
        expect(announce(backline)).toEqual({ next: 0, ice: ['stun:stun.example:3478'] });
        expect(liveBackline(BAND)).toMatchObject({ by: 'Anna', public: true, joined: 0, page: '<p>remote</p>' });
        expect(liveBackline(OTHER_BAND)).toBeNull();
    });

    it('lets members in, and others with a guest token for the PIN when shared publicly', () => {
        expect(mayEnter(BAND, true, undefined)).toBe(false); // nothing is live
        announce(backline);
        expect(mayEnter(BAND, true, undefined)).toBe(true);
        expect(admitGuest(BAND, '000000')).toBeNull();
        expect(admitGuest(BAND, '')).toBeNull();
        const token = admitGuest(BAND, '123456')!;
        expect(mayEnter(BAND, false, token)).toBe(true);
        expect(mayEnter(BAND, false, '123456')).toBe(false); // the PIN itself is no pass
        expect(mayEnter(BAND, false, 'made-up')).toBe(false);
        announce({ ...backline, public: false });
        expect(mayEnter(BAND, false, token)).toBe(false);
        expect(admitGuest(BAND, '123456')).toBeNull();
    });

    it('drops guests when the PIN changes or another Backline announces', () => {
        announce(backline);
        const token = admitGuest(BAND, '123456')!;
        announce({ ...backline, page: '<p>new page</p>' });
        expect(mayEnter(BAND, false, token)).toBe(true);
        announce({ ...backline, pin: '654321' });
        expect(mayEnter(BAND, false, token)).toBe(false);
        const next = admitGuest(BAND, '654321')!;
        announce({ ...backline, pin: '654321', instance: 'b' });
        expect(mayEnter(BAND, false, next)).toBe(false);
    });

    it('passes messages both ways', async () => {
        announce(backline);
        const host = hostFor(BAND, 'a', 'hash');
        const id = join(BAND, 'user:1', 'Anna', false, 2)!;
        toHost(id, ['{"t":"hello"}']);
        expect((await host.inbox.pull(0)).items).toEqual([{ c: id, join: 'Anna' }, { c: id, m: '{"t":"hello"}' }]);
        toClients(host, [{ c: id, m: '{"t":"hi"}' }, { c: 'nobody', m: 'lost' }]);
        expect((await clientFor(id).inbox.pull(0)).items).toEqual(['{"t":"hi"}']);
    });

    it('kicks out the previous Backline and its browsers when another announces', () => {
        announce(backline);
        const id = join(BAND, 'user:1', 'Anna', false, 2)!;
        announce({ ...backline, instance: 'b' });
        expect(() => hostFor(BAND, 'a', 'hash')).toThrow();
        expect(() => clientFor(id)).toThrow();
        expect(hostFor(BAND, 'b', 'hash').instance).toBe('b');
    });

    it('seats as many guests as the band may have, and members always', () => {
        announce(backline);
        expect(join(BAND, 'guest:a', 'Guest', true, 2)).not.toBeNull();
        expect(join(BAND, 'guest:b', 'Guest', true, 2)).not.toBeNull();
        expect(join(BAND, 'guest:c', 'Guest', true, 2)).toBeNull();
        expect(join(BAND, 'guest:a', 'Guest', true, 2)).not.toBeNull(); // in another window
        expect(join(BAND, 'user:1', 'Anna', false, 2)).not.toBeNull();
        expect(liveBackline(BAND)?.joined).toBe(3);
    });

    it('gives a person one seat: the window that had it is told so, and Backline that it left', async () => {
        announce(backline);
        announce(otherBackline);
        const first = join(BAND, 'user:1', 'Anna', false, 2)!;
        const second = join(OTHER_BAND, 'user:1', 'Anna', false, 2)!;
        expect(() => clientFor(first)).toThrow(expect.objectContaining({ status: 409 }));
        expect(clientFor(second).band).toBe(OTHER_BAND);
        expect((await hostFor(BAND, 'a', 'hash').inbox.pull(0)).items).toEqual([{ c: first, join: 'Anna' }, { c: first, leave: true }]);
    });
});

describe("bands' live sessions", () => {
    beforeEach(() => ['hash', 'other'].forEach(dropHost));

    it('run side by side, each with its own Backline, guests and messages', async () => {
        announce(backline);
        announce(otherBackline);
        expect(hostFor(BAND, 'a', 'hash').band).toBe(BAND);
        expect(hostFor(OTHER_BAND, 'z', 'other').band).toBe(OTHER_BAND);

        expect(admitGuest(BAND, '999999')).toBeNull();
        const token = admitGuest(OTHER_BAND, '999999')!;
        expect(mayEnter(BAND, false, token)).toBe(false);
        expect(mayEnter(OTHER_BAND, false, token)).toBe(true);

        const anna = join(BAND, 'user:1', 'Anna', false, 2)!;
        toClients(hostFor(OTHER_BAND, 'z', 'other'), [{ c: anna, m: 'not for Anna' }]);
        toClients(hostFor(BAND, 'a', 'hash'), [{ c: anna, m: 'for Anna' }]);
        expect((await clientFor(anna).inbox.pull(0)).items).toEqual(['for Anna']);
    });

    it('may share a PIN', () => {
        announce(otherBackline);
        announce({ ...backline, pin: '999999' });
        expect(admitGuest(BAND, '999999')).not.toBeNull();
        expect(admitGuest(OTHER_BAND, '999999')).not.toBeNull();
    });

    it('count guests per band', () => {
        announce(backline);
        announce(otherBackline);
        join(BAND, 'guest:a', 'Guest', true, 2);
        join(BAND, 'guest:b', 'Guest', true, 2);
        expect(join(BAND, 'guest:c', 'Guest', true, 2)).toBeNull();
        expect(join(OTHER_BAND, 'guest:c', 'Guest', true, 2)).not.toBeNull();
    });

    it('end one at a time', () => {
        announce(backline);
        announce(otherBackline);
        dropHost('hash');
        expect(liveBackline(BAND)).toBeNull();
        expect(liveBackline(OTHER_BAND)).not.toBeNull();
    });

    it('end when who linked it leaves the band', () => {
        announce(backline);
        dropHostOf(BAND, 2);
        expect(liveBackline(BAND)).not.toBeNull();
        dropHostOf(BAND, 1);
        expect(liveBackline(BAND)).toBeNull();
    });
});
