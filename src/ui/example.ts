import { useMemo } from 'react';
import type { Counts } from '../shared/exchange.ts';
import type { FollowUp, Home, Insights, Partner, Partnership } from './api.ts';
import { example as words } from './copy.ts';
import { addDays, useToday } from './days.ts';
import { networkOf } from './offices.ts';
import { REGIONS } from './regions.ts';

const [EUROPE = 0, ASIA_PACIFIC = 0, MIDDLE_EAST_AND_AFRICA = 0, AMERICAS = 0] = REGIONS;
// No office has such an ID.
const [MC, LC, EGYPT, INDIA, BRAZIL, POLAND, KENYA, ITALY] = [-1, -2, -3, -4, -5, -6, -7, -8];
const [LINA, OMAR] = [-1, -2];

const { places, people, whats, notes } = words;
const mc = (id: number, name: string, parentId: number) => ({ id, name, type: 'mc' as const, parentId, open: true });
const offices = networkOf([
  ...REGIONS.map((id) => ({ id, name: '', type: 'region' as const, parentId: null, open: true })),
  mc(MC, '', MIDDLE_EAST_AND_AFRICA),
  { id: LC, name: places.lc, type: 'lc', parentId: MC, open: true },
  mc(EGYPT, places.egypt, MIDDLE_EAST_AND_AFRICA),
  mc(INDIA, places.india, ASIA_PACIFIC),
  mc(BRAZIL, places.brazil, AMERICAS),
  mc(POLAND, places.poland, EUROPE),
  mc(KENYA, places.kenya, MIDDLE_EAST_AND_AFRICA),
  mc(ITALY, places.italy, EUROPE),
]);
const members = [
  { id: LINA, name: people.lina, here: true },
  { id: OMAR, name: people.omar, here: true },
];
const EPS: [partnerId: number, ...counts: [applied: number, approved: number, realized: number]][] = [
  [INDIA, 88, 23, 17],
  [BRAZIL, 96, 17, 13],
  [EGYPT, 60, 14, 11],
  [POLAND, 40, 9, 8],
];

/** An invented office. It stands wherever there is nothing real yet, drawn by the same code. */
function exampleOf(today: string) {
  const day = (days: number) => addDays(today, days);
  const partner = (id: number, talked: number, statuses: Partial<Partner>): Partner => ({
    ...{ id, gv: null, gta: null, gte: null, lastOn: day(-talked) },
    approved: EPS.find(([partnerId]) => partnerId === id)?.[2] ?? 0,
    ...statuses,
  });
  const due = (id: number, partnerId: number, assigneeId: number, days: number, what: string): FollowUp => ({
    ...{ id, partnerId, assigneeId, what, communicationId: id, programme: 'gv' },
    dueOn: day(days),
  });
  const next = due(-3, BRAZIL, LINA, 4, whats.goal);
  const home: Home = {
    members,
    partners: [
      partner(EGYPT, 12, { gv: 'active', gte: 'prospect' }),
      partner(INDIA, 5, { gv: 'active', gta: 'active' }),
      partner(BRAZIL, 2, { gv: 'active', gta: 'paused' }),
      partner(POLAND, 24, { gta: 'active' }),
      partner(KENYA, 40, { gv: 'prospect' }),
      partner(ITALY, 130, { gv: 'inactive', gte: 'paused' }),
    ],
    openFollowUps: [due(-1, EGYPT, LINA, -6, whats.draft), due(-2, INDIA, OMAR, -2, whats.dates), next],
    sync: { lastOkAt: Date.parse(today), left: 0, failed: false },
  };
  const talk = { partnerId: BRAZIL, programme: 'gv', authorId: LINA, importId: null, createdAt: today } as const;
  const talks: Partnership['communications'] = [
    {
      ...{ ...talk, id: -2, type: 'call', topic: 'partnership_deal', occurredOn: day(-2), notes: notes.goal },
      followUps: [{ ...next, completedAt: null, createdAt: today }],
    },
    {
      ...{ ...talk, id: -1, type: 'message', topic: 'relationship', occurredOn: day(-16), notes: notes.first },
      followUps: [{ ...next, id: -4, what: whats.call, dueOn: day(-2), completedAt: day(-2), createdAt: today }],
    },
  ];
  const insights = (months: string[]): Insights => ({
    months,
    finished: [
      { assigneeId: LINA, days: 2, programme: 'gv' },
      { assigneeId: OMAR, days: 4, programme: 'gv' },
    ],
    conversations: months.flatMap((month, m) =>
      EPS.map(([partnerId], p) => ({ partnerId, month, programme: 'gv' as const, count: (m * 2 + p * 3) % 5 })),
    ),
    hosts: EPS.map(([id, applied, approved, realized]) => {
      const gv: Counts = { applied, approved, realized };
      return { id, mcId: id, months: { [months.at(-1) ?? '']: { gv } } };
    }),
  });
  return { offices, home, talks, insights, overview: [{ id: LC, home }] };
}

export function useExample() {
  const today = useToday();
  return useMemo(() => exampleOf(today), [today]);
}
