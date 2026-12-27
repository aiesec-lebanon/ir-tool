import { runInDurableObject } from 'cloudflare:test';
import { env, exports } from 'cloudflare:workers';
import { describe, expect, it, vi } from 'vitest';
import { monthsBack } from '../../src/shared/exchange.ts';
import { newCommunication } from '../../src/shared/input.ts';
import { loadDirectory } from '../../src/worker/directory.ts';
import type { OfficeStore } from '../../src/worker/office-store.ts';
import { placeOf } from '../../src/worker/stores.ts';
import { lc, mc } from '../fake-expa/world.ts';
import { as, enter, store } from './people.ts';

const [BEIRUT, BYBLOS, CAIRO, KRAKOW] = [lc('Beirut'), lc('Byblos'), lc('Cairo'), lc('Krakow')];
const [LEBANON, EGYPT] = [mc('Lebanon'), mc('Egypt')];
const [AI, MIDDLE_EAST_AND_AFRICA, EUROPE] = [1626, 1632, 1629];

const call = (partnerId: number, assigneeId = 1) => ({
  partnerId,
  type: 'call',
  topic: 'ep_case',
  programme: 'gta',
  occurredOn: '2026-12-20',
  notes: 'secret note',
  followUp: { what: 'Send the contract', dueOn: '2026-12-22', assigneeId },
});
type Home = {
  members: unknown[];
  partners: { id: number; lastOn: string | null }[];
  openFollowUps: { id: number; partnerId: number }[];
};

describe('who reaches which database', () => {
  it('keeps every office in its own', async () => {
    await enter(BEIRUT, 1);
    await enter(BYBLOS, 2);
    const beirut = await as([BEIRUT]);
    const byblos = await as([BYBLOS], 2);
    expect((await beirut('POST', `/offices/${BEIRUT}/communications`, call(CAIRO))).status).toBe(201);

    expect((await byblos('GET', `/offices/${BEIRUT}/home`)).status).toBe(403);
    expect((await byblos('GET', `/offices/${BEIRUT}/partners/${CAIRO}`)).status).toBe(403);
    expect((await byblos('POST', `/offices/${BEIRUT}/communications`, call(CAIRO, 2))).status).toBe(403);
    const own = await byblos('GET', `/offices/${BYBLOS}/partners/${CAIRO}`);
    expect(await own.json()).toMatchObject({ communications: [] });
    expect(await (await beirut('GET', `/offices/${BEIRUT}/partners/${CAIRO}`)).json()).toMatchObject({
      communications: [{ notes: 'secret note', followUps: [{ what: 'Send the contract' }] }],
    });
  });

  it.each([
    ['its MC', LEBANON, 200],
    ['its Region', MIDDLE_EAST_AND_AFRICA, 200],
    ['AI', AI, 200],
    ['another MC', EGYPT, 403],
    ['another Region', EUROPE, 403],
  ])('lets %s read an LC as it should, and never change it', async (_, held, read) => {
    await enter(BEIRUT, 1);
    const reader = await as([held]);
    expect((await reader('GET', `/offices/${BEIRUT}/home`)).status).toBe(read);
    expect((await reader('GET', `/offices/${BEIRUT}/partners/${CAIRO}`)).status).toBe(read);
    expect((await reader('POST', `/offices/${BEIRUT}/communications`, call(CAIRO))).status).toBe(403);
    expect((await reader('PATCH', `/offices/${BEIRUT}/follow-ups/1`, { done: true })).status).toBe(403);
    const status = `/offices/${BEIRUT}/partners/${CAIRO}/programmes/gv`;
    expect((await reader('PUT', status, { status: 'active' })).status).toBe(403);
  });

  it('does not let an LC look up', async () => {
    const beirut = await as([BEIRUT]);
    expect((await beirut('GET', `/offices/${LEBANON}/home`)).status).toBe(403);
    expect((await beirut('GET', `/offices/${LEBANON}/overview`)).status).toBe(403);
  });

  it('keeps an MC out of its own network until the tool opens to it', async () => {
    const nour = await as([EGYPT]);
    expect((await nour('GET', `/offices/${EGYPT}/home`)).status).toBe(403);
    expect((await nour('POST', `/offices/${EGYPT}/communications`, call(BEIRUT))).status).toBe(403);
    const offices = await (await nour('GET', '/offices')).json<{ id: number; open: boolean }[]>();
    const open = (id: number) => offices.find((office) => office.id === id)?.open;
    expect([LEBANON, BEIRUT, EGYPT, CAIRO].map(open)).toEqual([true, true, false, false]);
  });

  it('shows someone without a position that counts nothing at all', async () => {
    const nobody = await as([]);
    expect((await nobody('GET', '/me')).status).toBe(200);
    for (const path of ['/offices', `/offices/${BEIRUT}/home`, `/offices/${LEBANON}/overview`])
      expect((await nobody('GET', path)).status).toBe(403);
  });

  it('leaves nothing of an office in the cache of the browser', async () => {
    await enter(BEIRUT, 1);
    const beirut = await as([BEIRUT]);
    for (const path of ['/me', `/offices/${BEIRUT}/home`, `/offices/${BEIRUT}/partners/${CAIRO}`])
      expect((await beirut('GET', path)).headers.get('cache-control')).toBe('no-store');
  });

  it('signs people out after their time is up', async () => {
    const late = await as([BEIRUT], 1, Date.now() - 1);
    expect((await late('GET', '/me')).status).toBe(401);
    expect((await late('GET', `/offices/${BEIRUT}/home`)).status).toBe(401);
  });

  it('refuses a missing, forged or cross-site request', async () => {
    expect((await exports.default.fetch('https://ir.test/api/me')).status).toBe(401);
    const forged = await exports.default.fetch('https://ir.test/api/me', { headers: { cookie: '__Host-session=x.y' } });
    expect(forged.status).toBe(401);
    const crossSite = await exports.default.fetch(`https://ir.test/api/offices/${BEIRUT}/communications`, {
      method: 'POST',
      headers: { origin: 'https://elsewhere.test', 'content-type': 'text/plain' },
      body: '{}',
    });
    expect(crossSite.status).toBe(403);
  });
});

describe('logging a conversation', () => {
  it('works with an LC or an MC abroad, and with nobody else', async () => {
    await enter(BEIRUT, 1);
    const me = await as([BEIRUT]);
    const status = async (partnerId: number) =>
      (await me('POST', `/offices/${BEIRUT}/communications`, call(partnerId))).status;
    expect(await status(KRAKOW)).toBe(201);
    expect(await status(EGYPT)).toBe(201);
    expect(await status(BYBLOS)).toBe(422);
    expect(await status(LEBANON)).toBe(422);
    expect(await status(EUROPE)).toBe(422);
    expect(await status(99_999)).toBe(422);
  });

  it('answers with the new home, the partner moved to the day of the talk', async () => {
    await enter(BEIRUT, 1);
    const me = await as([BEIRUT]);
    const log = async (occurredOn: string) => {
      const answer = await me('POST', `/offices/${BEIRUT}/communications`, { ...call(KRAKOW), occurredOn });
      return (await answer.json<Home>()).partners.find((p) => p.id === KRAKOW)?.lastOn;
    };
    expect(await log('2026-12-21')).toBe('2026-12-21');
    expect(await log('2026-11-01')).toBe('2026-12-21');
  });

  it('saves the conversation and its follow-up together, or neither', async () => {
    await enter(BYBLOS, 2);
    await runInDurableObject(await store(BYBLOS), (office: OfficeStore, { storage }) => {
      storage.sql.exec('alter table follow_ups rename to elsewhere');
      expect(() => office.log(2, newCommunication.parse(call(CAIRO, 2)))).toThrow('no such table');
      storage.sql.exec('alter table elsewhere rename to follow_ups');
      expect(office.partner(CAIRO).communications).toEqual([]);
    });
  });

  it('names the wrong fields without repeating what was written', async () => {
    const me = await as([BEIRUT]);
    const bad = { ...call(CAIRO), occurredOn: '2026-02-31', followUp: { ...call(CAIRO).followUp, what: '' } };
    const refused = await me('POST', `/offices/${BEIRUT}/communications`, bad);
    expect(refused.status).toBe(422);
    expect(await refused.json()).toEqual({ error: 'invalid', fields: ['occurredOn', 'followUp.what'] });
  });
});

describe('who writes too fast', () => {
  it('waits for the next minute, and nobody else does', async () => {
    const noon = Date.parse('2026-12-27T12:00:00Z');
    const clock = vi.spyOn(Date, 'now').mockReturnValue(noon);
    const SAIDA = lc('Saida');
    await enter(SAIDA, 1);
    await enter(SAIDA, 2);
    const until = noon + 600_000;
    const [me, other] = [await as([SAIDA], 1, until), await as([SAIDA], 2, until)];
    const set = async (who: typeof me) => {
      const path = `/offices/${SAIDA}/partners/${CAIRO}/programmes/gv`;
      const answer = await who('PUT', path, { status: 'active' });
      return [answer.status, answer.ok ? null : await answer.json()];
    };
    for (let i = 0; i < 60; i++) expect(await set(me)).toEqual([200, null]);
    expect(await set(me)).toEqual([429, { error: 'slow_down' }]);
    expect((await me('GET', `/offices/${SAIDA}/home`)).status).toBe(200);
    expect(await set(other)).toEqual([200, null]);
    clock.mockReturnValue(noon + 60_000);
    expect(await set(me)).toEqual([200, null]);
    clock.mockRestore();
  });
});

describe('a name', () => {
  it('fades two years after the last visit, and comes back with its owner', async () => {
    const TRIPOLI = lc('Tripoli');
    await enter(TRIPOLI, 1);
    await enter(TRIPOLI, 2);
    const names = async () => (await office.home()).members.map(({ name, here }) => [name, here]);
    const office = await store(TRIPOLI);
    const visited = (id: number, daysAgo: number) =>
      runInDurableObject(office, (_, { storage }) => {
        storage.sql.exec('update members set last_seen_at = ? where id = ?', Date.now() - daysAgo * 86_400_000, id);
      });
    await visited(1, 729);
    await visited(2, 731);
    await runInDurableObject(office, (object: OfficeStore) => object.alarm());
    expect(await names()).toEqual([
      ['P1', false],
      ['Former member', false],
    ]);
    await enter(TRIPOLI, 2);
    expect(await names()).toEqual([
      ['P1', false],
      ['P2', true],
    ]);
  });
});

describe('a long partnership', () => {
  it('answers with the newest, how many there are, and the older ones when asked', async () => {
    const MILAN = lc('Milan');
    await enter(BEIRUT, 1);
    await runInDurableObject(await store(BEIRUT), (office) => {
      for (let day = 0; day < 120; day++) {
        const occurredOn = new Date(Date.UTC(2026, 0, 1 + day)).toISOString().slice(0, 10);
        office.log(100 + (day % 3), newCommunication.parse({ ...call(MILAN), occurredOn }));
      }
    });
    const me = await as([BEIRUT]);
    const ask = (query: string) => me('GET', `/offices/${BEIRUT}/partners/${MILAN}${query}`);
    type Answer = { total: number; communications: { occurredOn: string; followUps: unknown[] }[] };
    const first = await (await ask('')).json<Answer>();
    expect([first.total, first.communications.length, first.communications[0]?.occurredOn]).toEqual([
      120,
      12,
      '2026-04-30',
    ]);
    const all = await (await ask('?limit=200')).json<Answer>();
    expect(all.communications).toHaveLength(120);
    expect(all.communications.every(({ followUps }) => followUps.length === 1)).toBe(true);
    for (const wrong of ['0', '-1', 'all', '1001']) expect((await ask(`?limit=${wrong}`)).status).toBe(422);
  });
});

describe('a status', () => {
  const put = async (partnerId: number, programme: string, status: unknown) =>
    (await as([BEIRUT]))('PUT', `/offices/${BEIRUT}/partners/${partnerId}/programmes/${programme}`, { status });

  it('is set, cleared, and makes a partner of an office that was none', async () => {
    await enter(BEIRUT, 1);
    const statuses = async (status: string | null) =>
      (await (await put(KRAKOW, 'gte', status)).json<Home>()).partners.find(({ id }) => id === KRAKOW);
    expect(await statuses('prospect')).toMatchObject({ gte: 'prospect' });
    expect(await statuses(null)).toMatchObject({ gte: null });
  });

  it('is refused for an office of the same MC, an unknown programme and an unknown status', async () => {
    expect((await put(BYBLOS, 'gv', 'active')).status).toBe(422);
    expect((await put(CAIRO, 'igv', 'active')).status).toBe(404);
    expect((await put(CAIRO, 'gv', 'great')).status).toBe(422);
  });
});

describe('follow-ups', () => {
  it('close, reopen, and go with their conversation', async () => {
    await enter(BYBLOS, 2);
    const me = await as([BYBLOS], 2);
    const open = async (answer: Response) => (await answer.json<Home>()).openFollowUps.length;
    const logged = await me('POST', `/offices/${BYBLOS}/communications`, call(KRAKOW, 2));
    const { openFollowUps } = await logged.clone().json<Home>();
    const before = await open(logged);
    const patch = (done: boolean) => me('PATCH', `/offices/${BYBLOS}/follow-ups/${openFollowUps[0]?.id}`, { done });
    expect(await open(await patch(true))).toBe(before - 1);
    expect(await open(await patch(false))).toBe(before);

    const { communications } = await (await store(BYBLOS)).partner(KRAKOW);
    const home = await (await store(BYBLOS)).deleteCommunication(1, communications[0]?.id ?? 0);
    expect(home.openFollowUps).toHaveLength(before - 1);
    expect(home.partners.find((p) => p.id === KRAKOW)?.lastOn).toBeNull();
  });

  it('belong to someone in the same office', async () => {
    await enter(BEIRUT, 1);
    const me = await as([BEIRUT]);
    expect((await me('POST', `/offices/${BEIRUT}/communications`, call(CAIRO, 999))).status).toBe(422);
  });
});

describe('changing and deleting a conversation', () => {
  const [ATHENS, LIMA] = [lc('Athens'), lc('Lima')];
  type Talk = {
    id: number;
    partnerId: number;
    notes: string;
    followUps: { id: number; what: string; completedAt: unknown }[];
  };
  const logged = async (partnerId = ATHENS) => {
    await enter(BEIRUT, 1);
    const me = await as([BEIRUT]);
    await me('POST', `/offices/${BEIRUT}/communications`, call(partnerId));
    const newest = async (id = partnerId) =>
      (await (await me('GET', `/offices/${BEIRUT}/partners/${id}`)).json<{ communications: Talk[] }>())
        .communications[0] as Talk;
    const { id } = await newest();
    const path = `/offices/${BEIRUT}/communications/${id}`;
    return { me, id, path, newest, patch: (body: unknown) => me('PATCH', path, body) };
  };

  it('keeps the follow-up when it is left out, drops it with null, and changes or adds it with an object', async () => {
    const { me, patch, newest } = await logged();
    const [before] = (await newest()).followUps;
    expect((await patch({ notes: 'New words' })).status).toBe(200);
    expect(await newest()).toMatchObject({ notes: 'New words', followUps: [before] });

    const other = { what: 'Call them again', dueOn: '2027-01-08', assigneeId: 1 };
    await patch({ followUp: other });
    expect((await newest()).followUps).toMatchObject([{ id: before?.id, ...other, completedAt: null }]);

    await me('PATCH', `/offices/${BEIRUT}/follow-ups/${before?.id}`, { done: true });
    await patch({ followUp: { ...other, what: 'And once more' } });
    expect((await newest()).followUps.map(({ what }) => what)).toEqual(['Call them again', 'And once more']);

    await patch({ followUp: null });
    expect((await newest()).followUps.map(({ what }) => what)).toEqual(['Call them again']);
  });

  it('never has two open follow-ups', async () => {
    const { me, patch, newest } = await logged();
    const [first] = (await newest()).followUps;
    const reopen = () => me('PATCH', `/offices/${BEIRUT}/follow-ups/${first?.id}`, { done: false });
    await me('PATCH', `/offices/${BEIRUT}/follow-ups/${first?.id}`, { done: true });
    await patch({ followUp: { what: 'Another', dueOn: '2027-01-08', assigneeId: 1 } });
    expect((await reopen()).status).toBe(422);
    await patch({ followUp: null });
    expect((await reopen()).status).toBe(200);
  });

  it('moves to another partner, and both know when they last talked', async () => {
    const { patch, newest } = await logged(LIMA);
    const home = await (await patch({ partnerId: lc('Medellin'), occurredOn: '2026-12-01' })).json<Home>();
    const lastOn = (id: number) => home.partners.find((partner) => partner.id === id)?.lastOn;
    expect([lastOn(LIMA), lastOn(lc('Medellin'))]).toEqual([null, '2026-12-01']);
    expect((await newest(lc('Medellin'))).partnerId).toBe(lc('Medellin'));
  });

  it('is refused where logging would be', async () => {
    const { patch, me, path, newest, id } = await logged();
    for (const wrong of [
      {},
      { partnerId: BYBLOS },
      { type: 'letter' },
      { followUp: { ...call(1).followUp, what: '' } },
    ])
      expect((await patch(wrong)).status).toBe(422);
    expect((await patch({ followUp: { what: 'x', dueOn: '2027-01-08', assigneeId: 999 } })).status).toBe(422);
    expect((await me('PATCH', `/offices/${BEIRUT}/communications/999999`, { notes: 'x' })).status).toBe(404);
    const lebanon = await as([LEBANON]);
    expect((await lebanon('PATCH', path, { notes: 'x' })).status).toBe(403);
    expect((await lebanon('DELETE', path)).status).toBe(403);
    expect((await lebanon('DELETE', `/offices/${BEIRUT}/partners/${ATHENS}`)).status).toBe(403);
    expect(await newest()).toMatchObject({ id, notes: 'secret note' });
  });

  it('leaves nothing behind when it is deleted, nor when its partner is removed', async () => {
    const { me, path } = await logged(lc('Medellin'));
    await me('POST', `/offices/${BEIRUT}/communications`, call(lc('Medellin')));
    const left = () =>
      store(BEIRUT).then((office) =>
        runInDurableObject(office, (_, { storage }) => ({
          talks: storage.sql.exec('select id from communications where partner_id = ?', lc('Medellin')).toArray()
            .length,
          orphans: storage.sql
            .exec('select id from follow_ups where communication_id not in (select id from communications)')
            .toArray().length,
          partner: storage.sql.exec('select id from partnerships where id = ?', lc('Medellin')).toArray().length,
        })),
      );
    const before = await left();
    expect((await me('DELETE', path)).status).toBe(200);
    expect(await left()).toEqual({ talks: before.talks - 1, orphans: 0, partner: 1 });
    const home = await (await me('DELETE', `/offices/${BEIRUT}/partners/${lc('Medellin')}`)).json<Home>();
    expect(await left()).toEqual({ talks: 0, orphans: 0, partner: 0 });
    expect(home.partners.some(({ id }) => id === lc('Medellin'))).toBe(false);
    expect(home.openFollowUps.some(({ partnerId }) => partnerId === lc('Medellin'))).toBe(false);
  });
});

describe('the home row', () => {
  const keptAndDrawn = async (officeId: number) => {
    const office = await store(officeId);
    const kept = await office.home();
    await runInDurableObject(office, (_, { storage }) => storage.kv.put('home', { version: 'the last release' }));
    return [kept, await office.home()];
  };
  it('follows every change', async () => {
    await enter(BEIRUT, 1);
    const beirut = await store(BEIRUT);
    await vi.waitFor(async () => expect((await beirut.home()).sync.lastOkAt).not.toBeNull(), { timeout: 10_000 });
    const MILAN = lc('Milan');
    const newest = async (id = KRAKOW) => (await beirut.partner(id)).communications[0] ?? { id: 0 };
    const changes = [
      () => beirut.log(1, { ...call(KRAKOW), type: 'call', topic: 'ep_case', programme: 'gv' }),
      () => beirut.setStatus(1, KRAKOW, 'gte', 'prospect'),
      async () => beirut.updateFollowUp(1, (await beirut.home()).openFollowUps[0]?.id ?? 0, { done: true }),
      async () => beirut.changeCommunication(1, (await newest()).id, { followUp: null, occurredOn: '2026-12-26' }),
      async () =>
        beirut.changeCommunication(1, (await newest()).id, {
          ...call(MILAN),
          type: 'call',
          topic: 'ep_case',
          programme: 'gv',
        }),
      async () => beirut.deleteCommunication(1, (await newest(MILAN)).id),
      () => beirut.removePartner(1, MILAN),
      () => enter(BEIRUT, 4),
    ];
    for (const change of changes) {
      const before = await beirut.home();
      await change();
      const [kept, drawn] = await keptAndDrawn(BEIRUT);
      expect(kept).toEqual(drawn);
      expect(kept).not.toEqual(before);
    }
  });
});

describe('an MC and its LCs on one page', () => {
  it('answers with the MC first and every LC of it, also one nobody has opened', async () => {
    await enter(LEBANON, 1);
    await enter(BEIRUT, 3);
    const lina = await as([LEBANON]);
    const { offices, next } = await (await lina('GET', `/offices/${LEBANON}/overview`)).json<{
      offices: { id: number; home: Home }[];
      next: number | null;
    }>();
    expect(offices.map((o) => o.id)).toEqual([LEBANON, BEIRUT, BYBLOS, lc('Saida'), lc('Tripoli'), lc('Zahle')]);
    expect(offices.at(-1)?.home).toMatchObject({ members: [], partners: [] });
    expect(next).toBeNull();
    const rest = await (await lina('GET', `/offices/${LEBANON}/overview?from=4`)).json<{ offices: { id: number }[] }>();
    expect(rest.offices.map((o) => o.id)).toEqual([lc('Tripoli'), lc('Zahle')]);
  });
  it('never holds a note', async () => {
    await enter(BEIRUT, 1);
    await (await as([BEIRUT]))('POST', `/offices/${BEIRUT}/communications`, call(CAIRO));
    const answer = await (await as([LEBANON]))('GET', `/offices/${LEBANON}/overview`);
    const text = await answer.text();
    expect(text).toContain('Send the contract');
    expect(text).not.toContain('secret note');
  });
});

describe('the numbers for Insights', () => {
  const TRIPOLI = lc('Tripoli');
  const month = (back: number) => monthsBack(back + 1)[back] ?? '';
  type Numbers = { months: string[]; finished: unknown[]; conversations: unknown[]; hosts: unknown[] };
  const read = async (held: number, months: number | string) =>
    (await as([held]))('GET', `/offices/${TRIPOLI}/insights?months=${months}`);

  it('count the period asked for, and hold no word anyone wrote', async () => {
    await enter(TRIPOLI, 1);
    const me = await as([TRIPOLI]);
    const log = async (change: object) =>
      (await me('POST', `/offices/${TRIPOLI}/communications`, { ...call(CAIRO), ...change })).json<Home>();
    const { openFollowUps } = await log({ occurredOn: `${month(0)}-01` });
    await log({ occurredOn: `${month(2)}-28`, programme: null, followUp: null });
    await log({ occurredOn: `${month(2)}-01`, programme: null, followUp: null });
    await log({ occurredOn: `${month(3)}-28`, followUp: null });
    await me('PATCH', `/offices/${TRIPOLI}/follow-ups/${openFollowUps[0]?.id}`, { done: true });

    const answer = await read(TRIPOLI, 3);
    const text = await answer.clone().text();
    expect(text).not.toMatch(/secret note|Send the contract/);
    const { months, finished, conversations } = await answer.json<Numbers>();
    expect(months).toEqual([month(2), month(1), month(0)]);
    expect(finished).toEqual([{ assigneeId: 1, programme: 'gta', days: 0 }]);
    expect(conversations).toHaveLength(2);
    expect(conversations).toEqual(
      expect.arrayContaining([
        { partnerId: CAIRO, programme: 'gta', month: month(0), count: 1 },
        { partnerId: CAIRO, programme: null, month: month(2), count: 2 },
      ]),
    );
    expect((await (await read(TRIPOLI, 6)).json<Numbers>()).conversations).toHaveLength(3);
  });

  it('take the days between a follow-up and its end, and the EPs of the months inside', async () => {
    const tripoli = await store(TRIPOLI);
    await vi.waitFor(async () => expect((await tripoli.home()).sync.lastOkAt).not.toBeNull(), { timeout: 15_000 });
    await runInDurableObject(tripoli, (_, { storage: { sql } }) => {
      sql.exec('update follow_ups set created_at = completed_at - 5 * 86400000 where completed_at is not null');
      sql.exec('delete from exchange');
      const counts = { gv: { applied: 3, approved: 2, realized: 1 } };
      const add = (id: number, months: object) =>
        sql.exec(
          'insert into exchange (host_id, host_mc_id, months) values (?, ?, ?)',
          id,
          EGYPT,
          JSON.stringify(months),
        );
      add(CAIRO, { [month(1)]: counts, [month(5)]: counts });
      add(lc('Alexandria'), { [month(5)]: counts });
    });
    const { finished, hosts } = await (await read(TRIPOLI, 3)).json<Numbers>();
    expect(finished).toMatchObject([{ days: 5 }]);
    expect(hosts).toEqual([
      { id: CAIRO, mcId: EGYPT, months: { [month(1)]: { gv: { applied: 3, approved: 2, realized: 1 } } } },
    ]);
  });

  it('are for those who may read the office, over a period there is', async () => {
    expect((await read(LEBANON, 12)).status).toBe(200);
    expect((await read(BEIRUT, 12)).status).toBe(403);
    expect((await read(EGYPT, 12)).status).toBe(403);
    expect([(await read(TRIPOLI, 5)).status, (await read(TRIPOLI, '')).status]).toEqual([422, 422]);
  });
});

describe('where a database lives', () => {
  it('is inside the EU for every office in Europe, and near its Region for the others', async () => {
    const { all } = await loadDirectory(env);
    const places = [KRAKOW, mc('Poland'), BEIRUT, mc('India'), lc('Lima')].map((id) => placeOf(id, all));
    expect(places).toEqual(['eu', 'eu', 'me', 'apac', 'sam']);
  });
});
