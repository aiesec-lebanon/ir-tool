import { runInDurableObject } from 'cloudflare:test';
import { describe, expect, it, vi } from 'vitest';
import { allOf, gist, withNext } from '../../src/shared/import.ts';
import type { ImportedTalk } from '../../src/shared/input.ts';
import type { Home } from '../../src/worker/office-store.ts';
import { lc, mc } from '../fake-expa/world.ts';
import { as, enter, store } from './people.ts';

const [BEIRUT, BYBLOS] = [lc('Beirut'), lc('Byblos')];
const ABROAD = ['Cairo', 'Krakow', 'Hanoi', 'Lima', 'Athens'].map(lc);
type Answer = Home & { imported: { id: number; added: number; already: number } };

const talk = (change: Partial<ImportedTalk> = {}): ImportedTalk => ({
  ...{ partnerId: lc('Hanoi'), type: 'call', topic: 'relationship', programme: null },
  ...{ occurredOn: '2026-12-20', notes: 'secret note', followUps: [] },
  ...change,
});
const next = { what: 'Send draft', dueOn: '2027-01-05', assigneeId: 1, doneOn: null };

async function office(id: number) {
  const it = await store(id);
  await enter(id, 1);
  await vi.waitFor(async () => expect((await it.home()).sync.lastOkAt).not.toBeNull(), { timeout: 15_000 });
  const ask = await as([id]);
  const rows = () =>
    runInDurableObject(it, (_, { storage: { sql } }) =>
      ['partnerships', 'communications', 'follow_ups', 'exchange'].map((name) => [
        ...sql.exec(`select * from ${name} order by 1`),
      ]),
    );
  return {
    rows,
    home: () => it.home(),
    list: async () => (await ask('GET', `/offices/${id}/imports`)).json<{ id: number; size: number }[]>(),
    send: (talks: unknown[]) => ask('POST', `/offices/${id}/imports`, { talks }),
    back: (importId: number) => ask('DELETE', `/offices/${id}/imports/${importId}`),
  };
}
const answer = async (response: Response) => response.json<Answer>();

describe('what makes two talks the same', () => {
  it('is what was said, with or without the next step behind it', () => {
    expect([gist('Met'), gist(withNext('Met', 'Send draft')), gist('Met', 'Send draft')]).toEqual(Array(3).fill('Met'));
    expect([gist('', 'Send draft'), gist(withNext('', 'Send draft'))]).toEqual(Array(2).fill('Next: Send draft.'));
    expect([gist(''), gist('Next: we meet\nin May')]).toEqual(['', 'Next: we meet\nin May']);
  });

  it('in one sheet is everything a row says, so two next steps are two rows', () => {
    const twice = [allOf('Met', 'Send draft'), allOf('Met\nNext: Send draft.')];
    expect(twice).toEqual(Array(2).fill('Met\nNext: Send draft.'));
    expect(allOf('', 'Send draft')).toBe('Next: Send draft.');
    expect(allOf('Met\nNext: Ask them all.', 'Ask them...')).toBe('Met\nNext: Ask them all.');
  });
});

describe('an import', () => {
  it('takes 2,000 rows at once, adds nothing the second time, and leaves no trace when it is taken back', async () => {
    const beirut = await office(BEIRUT);
    await beirut.send([talk({ notes: 'Before', partnerId: lc('Cairo') })]);
    const before = { rows: await beirut.rows(), home: await beirut.home(), list: await beirut.list() };
    const sheet = Array.from({ length: 2000 }, (_, i) =>
      talk({
        partnerId: ABROAD[i % ABROAD.length] ?? 0,
        occurredOn: `2026-${String((i % 11) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`,
        notes: `Row ${i}`,
        followUps: i % 7 === 0 ? [{ ...next, doneOn: '2026-12-01' }] : i < ABROAD.length ? [next] : [],
      }),
    );
    const response = await beirut.send(sheet);
    expect(response.status).toBe(201);
    const { imported, partners, openFollowUps } = await answer(response);
    expect(imported).toMatchObject({ added: 2000, already: 0 });
    expect(partners.find(({ id }) => id === lc('Hanoi'))).toMatchObject({ lastOn: '2026-11-28', gv: null });
    expect(openFollowUps).toHaveLength(ABROAD.length - 1);
    expect(await beirut.list()).toEqual([{ id: imported.id, size: 2000 }, ...before.list]);

    expect((await answer(await beirut.send(sheet))).imported).toMatchObject({ added: 0, already: 2000 });
    expect(await beirut.list()).toHaveLength(before.list.length + 1);

    expect((await beirut.back(imported.id)).status).toBe(200);
    expect({ rows: await beirut.rows(), home: await beirut.home(), list: await beirut.list() }).toEqual(before);
  });

  it('is saved whole or not at all', async () => {
    const byblos = await office(BYBLOS);
    const before = await byblos.rows();
    const refused = async (...talks: unknown[]) => {
      const response = await byblos.send(talks);
      return [response.status, await response.json()];
    };
    const wrong = { ...talk(), occurredOn: 'soon', notes: 'secret note' };
    expect(await refused(talk(), wrong)).toEqual([422, { error: 'invalid', fields: ['talks.1.occurredOn'] }]);
    expect(await refused(talk(), talk({ partnerId: BEIRUT }))).toEqual([422, { error: 'unknown_partner' }]);
    const stranger = talk({ followUps: [{ ...next, assigneeId: 99 }] });
    expect(await refused(talk(), stranger)).toEqual([422, { error: 'assignee_not_member' }]);
    const twoOpen = talk({ followUps: [next, next] });
    expect(await refused(twoOpen)).toEqual([422, { error: 'invalid', fields: ['talks.0.followUps'] }]);
    expect(await refused()).toMatchObject([422, { error: 'invalid' }]);
    expect(await refused(...Array(2001).fill(talk()))).toMatchObject([422, { error: 'invalid' }]);
    expect(await byblos.rows()).toEqual(before);
  });

  it('leaves out a row that is here, also when its next step has moved into the notes since', async () => {
    const byblos = await office(BYBLOS);
    const [first, second] = [talk({ followUps: [next] }), talk({ notes: '', followUps: [next] })];
    const again = talk({ notes: withNext('secret note', next.what) });
    const { imported } = await answer(await byblos.send([first, second, again]));
    expect(imported).toMatchObject({ added: 2, already: 1 });
    const later = [
      talk({ notes: withNext('secret note', next.what) }),
      talk({ notes: withNext('', next.what) }),
      talk({ occurredOn: '2026-12-21' }),
    ];
    expect((await answer(await byblos.send(later))).imported).toMatchObject({ added: 1, already: 2 });
  });

  it('keeps finished work finished, on its day', async () => {
    const byblos = await office(BYBLOS);
    const partnerId = lc('Lima');
    const before = (await byblos.home()).openFollowUps.length;
    const done = { ...next, doneOn: '2026-12-24' };
    const { openFollowUps } = await answer(await byblos.send([talk({ partnerId, followUps: [done] })]));
    expect(openFollowUps).toHaveLength(before);
    const { communications } = await (await store(BYBLOS)).partner(partnerId);
    expect(communications[0]?.followUps[0]?.completedAt).toEqual(new Date('2026-12-24'));
  });

  it('that is taken back leaves a partner somebody has used since', async () => {
    const byblos = await office(BYBLOS);
    const [used, unused] = [lc('Krakow'), lc('Athens')];
    const sent = await answer(await byblos.send([talk({ partnerId: used }), talk({ partnerId: unused })]));
    await (await as([BYBLOS]))('PUT', `/offices/${BYBLOS}/partners/${used}/programmes/gv`, { status: 'active' });
    const { partners } = await (await byblos.back(sent.imported.id)).json<Home>();
    expect(partners.find(({ id }) => id === used)).toMatchObject({ gv: 'active', lastOn: null });
    expect(partners.some(({ id }) => id === unused)).toBe(false);
  });

  it('stops an office that writes more than a day holds for all', async () => {
    const TRIPOLI = lc('Tripoli');
    const { send } = await office(TRIPOLI);
    await runInDurableObject(await store(TRIPOLI), (_, { storage: { kv } }) => {
      const kept = kv.get<{ today: { day: number; changes: number } }>('home');
      if (kept) kv.put('home', { ...kept, today: { ...kept.today, changes: 9_998 } });
    });
    const full = await send([talk({ followUps: [next] }), talk({ notes: 'another' })]);
    expect([full.status, await full.json()]).toEqual([429, { error: 'slow_down' }]);
    expect((await send([talk({ followUps: [next] })])).status).toBe(201);
    expect((await send([talk({ notes: 'another' })])).status).toBe(429);
  });

  it('is only for the office itself', async () => {
    const lina = await as([mc('Lebanon')]);
    expect((await lina('POST', `/offices/${BEIRUT}/imports`, { talks: [talk()] })).status).toBe(403);
    expect((await lina('DELETE', `/offices/${BEIRUT}/imports/1`)).status).toBe(403);
    expect((await lina('GET', `/offices/${BEIRUT}/imports`)).status).toBe(200);
  });
});
