import { PROGRAMMES, type Programme } from './domain.ts';

export const STAGES = ['applied', 'approved', 'realized'] as const;
/** How far back the first sync goes. */
export const FIRST_MONTHS = 24;
/** The periods Insights can show, in months. */
export const PERIODS = [3, 6, 12, 24] as const;
export type Stage = (typeof STAGES)[number];

export type Counts = Record<Stage, number>;
export type Months = Record<string, Partial<Record<Programme, Counts>>>;
export const NONE: Counts = { applied: 0, approved: 0, realized: 0 };

export const monthsBack = (count: number, now = new Date()): string[] =>
  Array.from({ length: count }, (_, i) =>
    new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)).toISOString().slice(0, 7),
  );

export function addUp(hosts: Months[]): Months {
  const sum: Months = {};
  for (const [month, programmes] of hosts.flatMap((months) => Object.entries(months))) {
    const into = { ...sum[month] };
    for (const programme of PROGRAMMES) {
      const more = programmes[programme];
      if (!more) continue;
      const { applied, approved, realized } = into[programme] ?? NONE;
      into[programme] = {
        applied: applied + more.applied,
        approved: approved + more.approved,
        realized: realized + more.realized,
      };
    }
    sum[month] = into;
  }
  return sum;
}

export const count = (months: Months, stage: Stage, within: string[], programmes: readonly Programme[] = PROGRAMMES) =>
  within
    .flatMap((month) => programmes.map((programme) => months[month]?.[programme]?.[stage] ?? 0))
    .reduce((sum, n) => sum + n, 0);
