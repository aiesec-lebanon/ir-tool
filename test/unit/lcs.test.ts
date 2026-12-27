import { describe, expect, it } from 'vitest';
import type { Home, Overview } from '../../src/ui/api.ts';
import { lateIn, rowsOf } from '../../src/ui/lcs/rows.ts';
import { networkOf } from '../../src/ui/offices.ts';
import { lc, mc, OFFICES } from '../fake-expa/world.ts';

const TODAY = '2027-01-11';
const offices = networkOf(OFFICES.map((office) => ({ ...office, open: true })));
const [LEBANON, BEIRUT, SAIDA, TRIPOLI, ZAHLE, BYBLOS] = [
  mc('Lebanon'),
  ...['Beirut', 'Saida', 'Tripoli', 'Zahle', 'Byblos'].map(lc),
] as [number, number, number, number, number, number];
const [CAIRO, KRAKOW, ATHENS, MILAN] = ['Cairo', 'Krakow', 'Athens', 'Milan'].map(lc) as [
  number,
  number,
  number,
  number,
];

type Partners = [id: number, lastOn: string | null, dueOn?: string][];
const answer = (id: number, partners: Partners): Overview['offices'][number] => ({
  id,
  home: {
    members: [{ id: 1, name: 'Yara Khalil', here: true }],
    sync: { lastOkAt: '2027-01-11T01:00:00.000Z' },
    partners: partners.map(([id, lastOn]) => ({ id, gv: 'active', gta: null, gte: null, lastOn, approved: 0 })),
    openFollowUps: partners.flatMap(([partnerId, , dueOn], i) =>
      dueOn ? [{ id: i, what: `Call ${partnerId}`, dueOn, assigneeId: 1, partnerId, communicationId: i }] : [],
    ),
  } as unknown as Home,
});
const unused = (id: number) => ({ id, home: { members: [], partners: [], openFollowUps: [] } as unknown as Home });

const answers = [
  answer(LEBANON, [[mc('Brazil'), '2026-12-20', '2027-01-07']]),
  answer(BEIRUT, [
    [MILAN, null],
    [KRAKOW, '2027-01-06', '2027-01-12'],
    [ATHENS, '2026-12-17', '2027-01-09'],
    [CAIRO, '2027-01-08', '2027-01-05'],
  ]),
  { id: BYBLOS, home: null },
  answer(SAIDA, [[CAIRO, '2026-11-01']]),
  answer(TRIPOLI, [[CAIRO, '2026-12-17', '2026-12-30']]),
  unused(ZAHLE),
];

describe('the offices of an MC', () => {
  it('start with whoever is late the longest, then go by name', () => {
    const rows = rowsOf(answers, offices, TODAY, []);
    expect(rows.map(({ name }) => name)).toEqual(['Tripoli', 'Beirut', 'Lebanon', 'Byblos', 'Saida', 'Zahle']);
    expect(rows.map(({ state }) => state)).toEqual(['used', 'used', 'used', 'failed', 'used', 'unused']);
  });

  it('show late partners first, then whoever talked last', () => {
    const beirut = rowsOf(answers, offices, TODAY, []).find(({ id }) => id === BEIRUT);
    expect(beirut?.partners.map(({ id }) => id)).toEqual([CAIRO, ATHENS, KRAKOW, MILAN]);
    expect(beirut?.rings.map((ring) => ring.map(({ id }) => id))).toEqual([[CAIRO, KRAKOW], [ATHENS], [], [MILAN]]);
  });

  it('lose a partner when its only programme is off, and keep their place', () => {
    const rows = rowsOf(answers, offices, TODAY, ['gv']);
    expect(rows.map(({ name, partners }) => [name, partners.length])[0]).toEqual(['Tripoli', 0]);
  });

  it('say together what is late, longest first', () => {
    const late = lateIn(answers, offices, TODAY).map(({ officeId, partnerId }) => [officeId, partnerId]);
    expect(late).toEqual([
      [TRIPOLI, CAIRO],
      [BEIRUT, CAIRO],
      [LEBANON, mc('Brazil')],
      [BEIRUT, ATHENS],
    ]);
  });
});
