import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../herd/herdSettings', () => ({ herdSettings: () => ({ backlineStunServers: ['stun:stun.example:3478'] }) }));

import { admission, admitGuest, announce, clientFor, dropHost, dropHostOf, hostFor, isLiveGuest, join, liveBackline, toClients, toHost } from './liveSession';
import { Mailbox } from './mailbox';

const BAND = 1, OTHER_BAND = 2;
const backline = { band: BAND, instance: 'a', token: 5, user: 1, by: 'Anna', members: true, public: true, pin: '123456', page: '<p>remote</p>' };
const anna = { user: 1, token: 5 }, zoe = { user: 2, token: 6 };
const otherBackline = { band: OTHER_BAND, instance: 'z', token: 6, user: 2, by: 'Zoe', members: true, public: true, pin: '999999', page: '<p>other</p>' };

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
    beforeEach(() => [5, 6].forEach(dropHost));

    it('is live once a Backline announces, with the page it sent', () => {
        expect(liveBackline(BAND)).toBeNull();
        expect(announce(backline)).toEqual({ next: 0, ice: ['stun:stun.example:3478'] });
        expect(liveBackline(BAND)).toMatchObject({ by: 'Anna', members: true, public: true, joined: 0, page: '<p>remote</p>' });
        expect(liveBackline(OTHER_BAND)).toBeNull();
    });

    it('lets visitors in with a guest token for the PIN, while shared publicly', () => {
        announce(backline);
        expect(admitGuest(BAND, '000000')).toBeNull();
        expect(admitGuest(BAND, '')).toBeNull();
        const token = admitGuest(BAND, '123456')!;
        expect(isLiveGuest(BAND, token)).toBe(true);
        expect(isLiveGuest(BAND, '123456')).toBe(false); // the PIN itself is no pass
        expect(isLiveGuest(BAND, 'made-up')).toBe(false);
        announce({ ...backline, public: false });
        expect(isLiveGuest(BAND, token)).toBe(false);
        expect(admitGuest(BAND, '123456')).toBeNull();
    });

    it('drops guests when the PIN changes or another Backline announces', () => {
        announce(backline);
        const token = admitGuest(BAND, '123456')!;
        announce({ ...backline, page: '<p>new page</p>' });
        expect(isLiveGuest(BAND, token)).toBe(true);
        announce({ ...backline, pin: '654321' });
        expect(isLiveGuest(BAND, token)).toBe(false);
        const next = admitGuest(BAND, '654321')!;
        announce({ ...backline, pin: '654321', instance: 'b' });
        expect(isLiveGuest(BAND, next)).toBe(false);
    });

    it('lets members in while Backline lets them, and guests while it shares publicly', () => {
        announce({ ...backline, members: false });
        const token = admitGuest(BAND, '123456')!;
        expect(admission(BAND, true, null)).toBeNull();
        expect(admission(BAND, true, token)).toBe('guest');
        announce(backline);
        expect(admission(BAND, true, null)).toBe('member');
        expect(admission(BAND, false, token)).toBe('guest');
        expect(admission(OTHER_BAND, true, null)).toBeNull();
    });

    it("ends the seats of who Backline stops letting in", () => {
        announce(backline);
        const member = join(BAND, 'user:1', 'Anna', 1, 2)!;
        const guest = join(BAND, 'guest:a', 'Guest', undefined, 2)!;
        announce({ ...backline, members: false });
        expect(() => clientFor(member)).toThrow(expect.objectContaining({ status: 410 }));
        expect(clientFor(guest).band).toBe(BAND);
        announce({ ...backline, members: false, public: false });
        expect(() => clientFor(guest)).toThrow(expect.objectContaining({ status: 410 }));
    });

    it('passes messages both ways', async () => {
        announce(backline);
        const host = hostFor(BAND, 'a', anna);
        const id = join(BAND, 'user:1', 'Anna', 1, 2)!;
        toHost(id, ['{"t":"hello"}']);
        expect((await host.inbox.pull(0)).items).toEqual([{ seat: id, joined: 'Anna', member: 1 }, { seat: id, message: '{"t":"hello"}' }]);
        toClients(host, [{ seat: id, message: '{"t":"hi"}' }, { seat: 'nobody', message: 'lost' }]);
        expect((await clientFor(id).inbox.pull(0)).items).toEqual(['{"t":"hi"}']);
    });

    it('kicks out the previous Backline and its browsers when another announces', () => {
        announce(backline);
        const id = join(BAND, 'user:1', 'Anna', 1, 2)!;
        announce({ ...backline, instance: 'b' });
        expect(() => hostFor(BAND, 'a', anna)).toThrow();
        expect(() => clientFor(id)).toThrow();
        expect(hostFor(BAND, 'b', anna).instance).toBe('b');
    });

    it("answers only the sign-in Backline announced with", () => {
        announce(backline);
        expect(() => hostFor(BAND, 'a', { user: 1, token: 7 })).toThrow(expect.objectContaining({ status: 403 }));
        expect(() => hostFor(BAND, 'a', { user: 1, token: null })).toThrow(expect.objectContaining({ status: 403 }));
    });

    it('seats as many guests as the band may have, and members always', () => {
        announce(backline);
        expect(join(BAND, 'guest:a', 'Guest', undefined, 2)).not.toBeNull();
        expect(join(BAND, 'guest:b', 'Guest', undefined, 2)).not.toBeNull();
        expect(join(BAND, 'guest:c', 'Guest', undefined, 2)).toBeNull();
        expect(join(BAND, 'guest:a', 'Guest', undefined, 2)).not.toBeNull(); // in another window
        expect(join(BAND, 'user:1', 'Anna', 1, 2)).not.toBeNull();
        expect(liveBackline(BAND)?.joined).toBe(3);
    });

    it('gives a person one seat: the window that had it is told so, and Backline that it left', async () => {
        announce(backline);
        announce(otherBackline);
        const first = join(BAND, 'user:1', 'Anna', 1, 2)!;
        const second = join(OTHER_BAND, 'user:1', 'Anna', 1, 2)!;
        expect(() => clientFor(first)).toThrow(expect.objectContaining({ status: 409 }));
        expect(clientFor(second).band).toBe(OTHER_BAND);
        expect((await hostFor(BAND, 'a', anna).inbox.pull(0)).items).toEqual([{ seat: first, joined: 'Anna', member: 1 }, { seat: first, left: true }]);
    });
});

describe("bands' live sessions", () => {
    beforeEach(() => [5, 6].forEach(dropHost));

    it('run side by side, each with its own Backline, guests and messages', async () => {
        announce(backline);
        announce(otherBackline);
        expect(hostFor(BAND, 'a', anna).band).toBe(BAND);
        expect(hostFor(OTHER_BAND, 'z', zoe).band).toBe(OTHER_BAND);

        expect(admitGuest(BAND, '999999')).toBeNull();
        const token = admitGuest(OTHER_BAND, '999999')!;
        expect(isLiveGuest(BAND, token)).toBe(false);
        expect(isLiveGuest(OTHER_BAND, token)).toBe(true);

        const annasSeat = join(BAND, 'user:1', 'Anna', 1, 2)!;
        toClients(hostFor(OTHER_BAND, 'z', zoe), [{ seat: annasSeat, message: 'not for Anna' }]);
        toClients(hostFor(BAND, 'a', anna), [{ seat: annasSeat, message: 'for Anna' }]);
        expect((await clientFor(annasSeat).inbox.pull(0)).items).toEqual(['for Anna']);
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
        join(BAND, 'guest:a', 'Guest', undefined, 2);
        join(BAND, 'guest:b', 'Guest', undefined, 2);
        expect(join(BAND, 'guest:c', 'Guest', undefined, 2)).toBeNull();
        expect(join(OTHER_BAND, 'guest:c', 'Guest', undefined, 2)).not.toBeNull();
    });

    it('end one at a time', () => {
        announce(backline);
        announce(otherBackline);
        dropHost(5);
        expect(liveBackline(BAND)).toBeNull();
        expect(liveBackline(OTHER_BAND)).not.toBeNull();
    });

    it('end when who hosts it leaves the band', () => {
        announce(backline);
        dropHostOf(BAND, 2);
        expect(liveBackline(BAND)).not.toBeNull();
        dropHostOf(BAND, 1);
        expect(liveBackline(BAND)).toBeNull();
    });
});
