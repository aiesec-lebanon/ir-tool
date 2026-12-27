import { runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { env, exports } from 'cloudflare:workers';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { canEdit, canView, type Office, officesHeld } from '../../src/shared/access.ts';
import { count, monthsBack } from '../../src/shared/exchange.ts';
import { loadDirectory, openTo, refreshDirectory } from '../../src/worker/directory.ts';
import { fetchPerson } from '../../src/worker/expa.ts';
import { storeFor } from '../../src/worker/stores.ts';
import { lc, mc, PEOPLE } from '../fake-expa/world.ts';

const LEBANON = mc('Lebanon');
afterEach(() => vi.restoreAllMocks());

describe('the office list', () => {
  it('knows every Region, MC and LC, each under the one above', async () => {
    const { all } = await loadDirectory(env);
    const types = Object.groupBy(all.values(), (office) => office.type);
    expect([types.ai?.length, types.region?.length, types.mc?.length, types.lc?.length]).toEqual([1, 4, 55, 125]);
    expect(types.lc?.every((office) => all.get(office.parentId ?? 0)?.type === 'mc')).toBe(true);
  });
  it('stays as it was when EXPA fails', async () => {
    await refreshDirectory(env);
    const before = await env.DIRECTORY.get('offices');
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('no', { status: 503 }));
    await expect(refreshDirectory(env)).rejects.toThrow('EXPA answered 503');
    expect(await env.DIRECTORY.get('offices')).toBe(before);
  });
  it('stays as it was when EXPA leaves out the LCs', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_, init) => {
      const [parent] = JSON.parse(String(init?.body)).variables.parents;
      const child = { 1626: '1', 1: '2' }[parent as number];
      const data = child ? [{ id: child, name: 'A', parent: { id: String(parent) } }] : [];
      return Response.json({ data: { committees: { paging: { total_pages: 1 }, data } } });
    });
    await expect(refreshDirectory(env)).rejects.toThrow('no office of type lc');
  });
  it.each([
    ['is much shorter than the last', (known: Office[]) => [...known, ...known.map((o) => ({ ...o, id: o.id + 1e6 }))]],
    [
      'moves an office into or out of Europe',
      (known: Office[]) => known.map((o) => (o.id === mc('Germany') ? { ...o, parentId: null } : o)),
    ],
  ])('stays as it was when the new one %s', async (_, change) => {
    await env.DIRECTORY.delete('offices');
    const before = JSON.stringify(change(await refreshDirectory(env)));
    await env.DIRECTORY.put('offices', before);
    await expect(refreshDirectory(env)).rejects.toThrow(/lists 185 offices|into or out of Europe/);
    expect(await env.DIRECTORY.get('offices')).toBe(before);
    await env.DIRECTORY.delete('offices');
  });
  it('keeps an LC closed whose MC it does not know', async () => {
    const { all } = await loadDirectory(env);
    const cairo = { id: lc('Cairo'), name: 'Cairo', type: 'lc', parentId: null } as const;
    const pilot = openTo('Lebanon', new Map([...all, [cairo.id, cairo]]));
    expect(canEdit([cairo.id], cairo.id, pilot)).toBe(false);
  });
  it('opens the MCs named with their LCs, also for those above, and nothing else', async () => {
    const { all } = await loadDirectory(env);
    const pilot = openTo('Lebanon', all);
    const [AI, MIDDLE_EAST_AND_AFRICA] = [1626, 1632];
    for (const held of [[LEBANON], [MIDDLE_EAST_AND_AFRICA], [AI]]) {
      expect([LEBANON, lc('Beirut'), mc('Egypt'), lc('Cairo')].map((id) => canView(held, id, pilot))).toEqual([
        true,
        true,
        false,
        false,
      ]);
    }
    expect(canEdit([lc('Cairo')], lc('Cairo'), pilot)).toBe(false);
    expect(canEdit([lc('Cairo')], lc('Cairo'), openTo('Lebanon, Egypt', all))).toBe(true);
    expect(canEdit([LEBANON], LEBANON, openTo('Lebanno', all))).toBe(false);
    expect(openTo('', all).size).toBe(all.size);
  });
});

describe('from a person in EXPA to the offices they hold', () => {
  it.each([
    ['lina', [LEBANON]],
    ['yara', [lc('Beirut')]],
    ['rami', [lc('Beirut')]],
    ['karim', []],
    ['sara', [1629]],
    ['aiko', [1626]],
    ['jana', [mc('Czechia'), 1629]],
  ])('%s', async (person, held) => {
    const { name, positions } = await fetchPerson(env.GIS_GRAPHQL_URL, `person-${person}`);
    expect(name).toBe(PEOPLE[person]?.name);
    expect(officesHeld(positions, (await loadDirectory(env)).all)).toEqual(held);
  });
});

async function firstDay(id: number, type: 'mc' | 'lc') {
  const store = storeFor(id, (await loadDirectory(env)).all);
  await store.enter({ id, type, mcId: LEBANON }, { id: 1, name: 'First' });
  await vi.waitFor(async () => expect((await store.home()).sync.lastOkAt).not.toBeNull(), { timeout: 15_000 });
  return store;
}

describe('the first day', () => {
  it('draws the MCs that took EPs from an MC', async () => {
    const lebanon = await firstDay(LEBANON, 'mc');
    const { partners } = await lebanon.home();
    const of = (name: string) => partners.find((p) => p.id === mc(name));
    expect(partners).toHaveLength(24);
    expect(of('Brazil')).toMatchObject({ gv: 'active', gta: 'active', gte: 'active', lastOn: null, approved: 35 });
    expect(of('Mexico')).toMatchObject({ gv: 'active', gta: 'paused', gte: null });
    expect(of('Spain')).toMatchObject({ gv: 'paused', gta: null, gte: null, approved: 0 });
    expect(of('Jordan')).toBeUndefined();

    const { months } = await lebanon.partner(mc('Brazil'));
    const sum = (stage: 'applied' | 'approved' | 'realized') => count(months, stage, monthsBack(12));
    expect([sum('applied'), sum('approved'), sum('realized')]).toEqual([157, 35, 29]);
  });

  it('draws the LCs that took EPs from an LC', async () => {
    const beirut = await firstDay(lc('Beirut'), 'lc');
    const { partners } = await beirut.home();
    expect(partners.map((p) => p.id).sort()).toEqual(
      [
        'Cairo',
        'Alexandria',
        'Krakow',
        'Athens',
        'Milan',
        'São Paulo',
        'Bandung',
        'Bangalore',
        'Medellin',
        'Casablanca',
        'Lima',
      ]
        .map(lc)
        .sort(),
    );
    const of = (name: string) => partners.find((p) => p.id === lc(name));
    expect(of('Cairo')).toMatchObject({ gv: 'active', gta: null, gte: 'active', approved: 9 });
    expect(of('Casablanca')).toMatchObject({ gv: 'paused', approved: 0 });
  });

  it('counts a partner MC as all its LCs together', async () => {
    const beirut = await firstDay(lc('Beirut'), 'lc');
    const approved = async (id: number) => count((await beirut.partner(id)).months, 'approved', monthsBack(12));
    expect(await approved(lc('Cairo'))).toBe(9);
    expect(await approved(lc('Alexandria'))).toBe(3);
    expect(await approved(mc('Egypt'))).toBe(12);
    const { partners } = await beirut.setStatus(1, mc('Egypt'), 'gv', 'prospect');
    expect(partners.find((p) => p.id === mc('Egypt'))).toMatchObject({ gv: 'prospect', approved: 12 });
  });

  it('keeps what people set before EXPA had answered', async () => {
    const byblos = storeFor(lc('Byblos'), (await loadDirectory(env)).all);
    await byblos.setStatus(1, lc('Cairo'), 'gv', 'inactive');
    await firstDay(lc('Byblos'), 'lc');
    expect((await byblos.home()).partners.find((p) => p.id === lc('Cairo'))).toMatchObject({ gv: 'inactive' });
  });
});

describe('every night after', () => {
  const ep = (hostMc: string, hostLc: string | null) => ({
    opportunity: { programme: { id: '7' }, home_mc: { id: hostMc }, host_lc: hostLc ? { id: hostLc } : null },
  });
  function expaAnswers(seen: string[] = []) {
    const thisMonth = monthsBack(1)[0];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      const { filters } = JSON.parse(String(init?.body)).variables;
      const from = filters.person_home_lc?.[0];
      if (from === 77) seen.push('asked');
      const data =
        filters.date_approved?.from === `${thisMonth}-01` ? [ep('30', '301'), ep('30', null), ep('7', '71')] : [];
      return Response.json({
        data: { allOpportunityApplication: { paging: { current_page: 1, total_pages: 1 }, data } },
      });
    });
    return seen;
  }

  it('spreads over runs, and writes nothing when nothing changed', async () => {
    const seen = expaAnswers();
    const store = exports.OfficeStore.getByName('77');
    await store.enter({ id: 77, type: 'lc', mcId: 7 }, { id: 1, name: 'A' });
    await vi.waitFor(async () => expect((await store.home()).sync.lastOkAt).not.toBeNull(), { timeout: 10_000 });
    expect(seen).toHaveLength(24 * 3);
    expect(await store.home()).toMatchObject({
      partners: [
        { id: 30, gv: 'active', approved: 2 },
        { id: 301, gv: 'active', approved: 1 },
      ],
      sync: { left: 0, failed: false },
    });

    await runInDurableObject(store, (_, { storage }) => {
      storage.sql.exec('create table touched (n)');
      for (const table of ['exchange', 'partnerships'])
        storage.sql.exec(
          `create trigger watch_${table} after update on ${table} begin insert into touched values (1); end`,
        );
    });
    await runDurableObjectAlarm(store);
    const touched = await runInDurableObject(
      store,
      (_, { storage }) => storage.sql.exec('select count(*) as n from touched').one().n,
    );
    expect(seen).toHaveLength(24 * 3 + 2 * 3);
    expect(touched).toBe(0);
  });

  it('takes back what EXPA takes back', async () => {
    expaAnswers();
    const store = exports.OfficeStore.getByName('79');
    await store.enter({ id: 79, type: 'lc', mcId: 7 }, { id: 1, name: 'A' });
    await vi.waitFor(async () => expect((await store.home()).sync.lastOkAt).not.toBeNull(), { timeout: 10_000 });
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      Response.json({ data: { allOpportunityApplication: { paging: { current_page: 1, total_pages: 1 }, data: [] } } }),
    );
    await runDurableObjectAlarm(store);
    expect((await store.home()).partners).toMatchObject([{ approved: 0 }, { approved: 0 }]);
  });

  it('goes on when somebody signs in after the nights have stopped', async () => {
    const store = exports.OfficeStore.getByName('80');
    const enter = () => store.enter({ id: 80, type: 'lc', mcId: 7 }, { id: 1, name: 'A' });
    expaAnswers();
    await enter();
    await vi.waitFor(async () => expect((await store.home()).sync.lastOkAt).not.toBeNull(), { timeout: 10_000 });
    const night = () => runInDurableObject(store, (_, { storage }) => storage.getAlarm());
    await runInDurableObject(store, (_, { storage }) => storage.deleteAlarm());
    expect(await night()).toBeNull();
    await enter();
    await vi.waitFor(async () => expect(await night()).toBeGreaterThan(Date.now()));
  });

  it('keeps the last good numbers when EXPA fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('no', { status: 401 }));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const store = exports.OfficeStore.getByName('78');
    await store.enter({ id: 78, type: 'mc', mcId: 78 }, { id: 1, name: 'A' });
    await vi.waitFor(async () =>
      expect((await store.home()).sync).toMatchObject({ failed: true, lastOkAt: null, left: 72 }),
    );
  });
});
