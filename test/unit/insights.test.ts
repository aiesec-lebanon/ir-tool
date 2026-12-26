import { describe, expect, it } from 'vitest';
import type { FollowUp, Home, Insights, Partner } from '../../src/ui/api.ts';
import {
  lanes,
  median,
  outcomes,
  percent,
  placesOn,
  standing,
  TODAY_AT,
  talks,
} from '../../src/ui/insights/numbers.ts';
import { networkOf } from '../../src/ui/offices.ts';
import { lc, mc, OFFICES } from '../fake-expa/world.ts';

const TODAY = '2027-01-11';
const offices = networkOf(OFFICES.map((office) => ({ ...office, open: true })));
const [EGYPT, CAIRO, ALEXANDRIA, BRAZIL] = [mc('Egypt'), lc('Cairo'), lc('Alexandria'), mc('Brazil')];

const partner = (id: number, change: Partial<Partner> = {}): Partner => ({
  id,
  gv: null,
  gta: null,
  gte: null,
  lastOn: null,
  approved: 0,
  ...change,
});
const due = (id: number, assigneeId: number, dueOn: string, programme: FollowUp['programme'] = 'gv'): FollowUp => ({
  id,
  what: 'Call',
  dueOn,
  assigneeId,
  partnerId: EGYPT,
  communicationId: id,
  programme,
});
const done = (assigneeId: number, days: number, programme: FollowUp['programme'] = 'gv') => ({
  assigneeId,
  days,
  programme,
});
const eps = (applied: number, approved: number, realized: number) => ({ applied, approved, realized });
const NOTHING: Insights = { months: ['2026-12', '2027-01'], finished: [], conversations: [], hosts: [] };

describe('how long it takes', () => {
  it('is the one in the middle, or between the two in the middle', () => {
    expect([[], [4], [9, 1, 2], [1, 2, 4, 90]].map(median)).toEqual([null, 4, 2, 3]);
  });
});

describe('follow-ups by person', () => {
  const home = {
    members: [
      { id: 1, name: 'Lina', here: true },
      { id: 2, name: 'Omar', here: true },
      { id: 3, name: 'Left, with work', here: false },
      { id: 4, name: 'Left, without', here: false },
      { id: 5, name: 'New', here: true },
    ],
    openFollowUps: [due(1, 1, '2027-01-07'), due(2, 1, TODAY), due(3, 3, '2027-01-10', null), due(4, 1, '2027-02-20')],
  } as Pick<Home, 'members' | 'openFollowUps'>;
  const finished = [done(1, 1), done(1, 3), done(1, 90, 'gte'), done(2, 4, null), done(4, 1)];

  it('has a line for whoever has something open, or finished something and is still here', () => {
    const { late, open, people } = lanes(home, finished, [], TODAY);
    expect([late, open]).toEqual([2, 4]);
    expect(people.map(({ name, usually }) => [name, usually])).toEqual([
      ['Lina', 3],
      ['Omar', 4],
      ['Left, with work', null],
    ]);
    expect(people[0]?.due.map(({ days }) => days)).toEqual([-4, 0, 40]);
  });

  it('leaves out what has no programme as soon as one is off', () => {
    const { late, open, people } = lanes(home, finished, ['gte'], TODAY);
    expect([late, open]).toEqual([1, 3]);
    expect(people.map(({ name, usually }) => [name, usually])).toEqual([['Lina', 2]]);
  });
});

describe('a day on the line', () => {
  it('is a third of the way for today, and waits at the edge when it is far off', () => {
    expect(TODAY_AT).toBeCloseTo(100 / 3);
    expect(placesOn([-40, -7, 0, 14]).map(({ left }) => Math.round(left))).toEqual([0, 0, 33, 100]);
  });

  it('moves aside for another one, never further than a few steps', () => {
    expect(placesOn([-40, -9, 3, 3, 20, 14]).map(({ aside }) => aside)).toEqual([0, 7, 0, 7, 0, -7]);
    expect(Math.max(...placesOn(Array(12).fill(2)).map(({ aside }) => aside))).toBeCloseTo(21);
  });
});

describe('where partners stand', () => {
  const partners = [
    partner(EGYPT, { gv: 'active', gta: 'active' }),
    partner(BRAZIL, { gv: 'paused', gte: 'active' }),
    partner(CAIRO, { gv: 'prospect' }),
  ];

  it('counts a partner once, however many programmes it is active in', () => {
    const { active, by } = standing(partners, []);
    expect(active).toBe(2);
    expect(by.active).toEqual({ gv: 1, gta: 1, gte: 1 });
    expect(by.paused).toEqual({ gv: 1, gta: 0, gte: 0 });
    expect(by.inactive).toEqual({ gv: 0, gta: 0, gte: 0 });
  });

  it('counts only the programmes that are on', () => expect(standing(partners, ['gte']).active).toBe(1));
});

describe('what came out of it', () => {
  const hosts: Insights['hosts'] = [
    { id: CAIRO, mcId: EGYPT, months: { '2027-01': { gv: eps(10, 4, 2) }, '2026-12': { gte: eps(6, 1, 1) } } },
    { id: ALEXANDRIA, mcId: EGYPT, months: { '2027-01': { gv: eps(5, 0, 0) } } },
  ];
  const insights = { ...NOTHING, hosts };
  const rows = (...given: Parameters<typeof outcomes>) =>
    outcomes(...given).rows.map(({ name, applied, approved, realized }) => [name, applied, approved, realized]);

  it('shows an MC next to its own LC, and still counts every EP once', () => {
    const partners = [partner(EGYPT), partner(CAIRO)];
    expect(rows(insights, partners, 'lc', [], offices)).toEqual([
      ['Egypt', 21, 5, 3],
      ['Cairo', 16, 5, 3],
      ['Alexandria', 5, 0, 0],
    ]);
    expect(outcomes(insights, partners, 'lc', [], offices)).toMatchObject(eps(21, 5, 3));
    expect(rows(insights, [partner(CAIRO)], 'mc', [], offices)).toEqual([
      ['Egypt', 21, 5, 3],
      ['Cairo', 16, 5, 3],
    ]);
    expect(outcomes(insights, [partner(CAIRO)], 'mc', [], offices)).toMatchObject(eps(21, 5, 3));
  });

  it('counts one programme, and one month', () => {
    const [egypt] = outcomes(insights, [], 'mc', ['gv', 'gta'], offices).rows;
    expect(egypt).toMatchObject(eps(6, 1, 1));
    expect(egypt?.months).toEqual([
      { month: '2026-12', ...eps(6, 1, 1) },
      { month: '2027-01', ...eps(0, 0, 0) },
    ]);
  });

  it('keeps a partner that got nobody, with what was said to it', () => {
    const conversations = [{ partnerId: BRAZIL, programme: null, month: '2027-01', count: 3 }];
    const brazil = { name: 'Brazil', conversations: 3, ...eps(0, 0, 0) };
    expect(outcomes({ ...NOTHING, conversations }, [partner(BRAZIL)], 'mc', [], offices).rows).toMatchObject([brazil]);
    expect(outcomes(NOTHING, [], 'mc', [], offices)).toEqual({ ...eps(0, 0, 0), rows: [] });
  });

  it('has no share of nothing', () => {
    expect([percent(0, 0), percent(0, 5), percent(35, 157), percent(5, 3)]).toEqual([null, 0, 22, 167]);
  });
});

describe('conversations', () => {
  const talked = (partnerId: number, month: string, count: number, programme: 'gv' | 'gte' | null = 'gv') => ({
    partnerId,
    month,
    count,
    programme,
  });
  const conversations = [
    talked(BRAZIL, '2026-12', 2),
    talked(EGYPT, '2027-01', 1),
    talked(EGYPT, '2027-01', 3, null),
    talked(EGYPT, '2026-12', 1, 'gte'),
  ];

  it('are counted by partner and month, the most first', () => {
    const { total, most, rows } = talks({ ...NOTHING, conversations }, [], offices);
    expect([total, most]).toEqual([7, 'Egypt']);
    expect(rows.map(({ name, total, byMonth }) => [name, total, byMonth])).toEqual([
      ['Egypt', 5, [1, 4]],
      ['Brazil', 2, [2, 0]],
    ]);
  });

  it('without a programme count only while all are on', () => {
    const { total, rows } = talks({ ...NOTHING, conversations }, ['gte'], offices);
    expect([total, rows.map(({ name }) => name)]).toEqual([3, ['Brazil', 'Egypt']]);
  });

  it('name nobody first when two are', () => {
    const even = [talked(BRAZIL, '2026-12', 2), talked(EGYPT, '2027-01', 2)];
    expect(talks({ ...NOTHING, conversations: even }, [], offices).most).toBeNull();
  });

  it('can be none', () => expect(talks(NOTHING, [], offices)).toEqual({ total: 0, most: null, rows: [] }));
});
