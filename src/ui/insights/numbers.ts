import { PROGRAMMES, type Programme, STATUSES, type Status } from '../../shared/domain.ts';
import { addUp, type Counts, count, STAGES } from '../../shared/exchange.ts';
import type { Home, Insights, Partner } from '../api.ts';
import { daysBetween } from '../days.ts';
import { type Network, type Place, placeOf } from '../offices.ts';

type Off = readonly Programme[];
const on = (off: Off) => PROGRAMMES.filter((programme) => !off.includes(programme));
/** What has no programme counts only while all three are on. */
const counts =
  (off: Off) =>
  ({ programme }: { programme: Programme | null }) =>
    programme ? !off.includes(programme) : off.length === 0;
const sum = (numbers: number[]) => numbers.reduce((total, n) => total + n, 0);

export function median(numbers: number[]): number | null {
  const sorted = numbers.toSorted((a, b) => a - b);
  const [low, high] = [sorted[(sorted.length - 1) >> 1], sorted[sorted.length >> 1]];
  return low === undefined || high === undefined ? null : (low + high) / 2;
}

/** A whole percentage, or nothing where there is nothing to divide by. */
export const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : null);

export function lanes(
  { members, openFollowUps }: Pick<Home, 'members' | 'openFollowUps'>,
  finished: Insights['finished'],
  off: Off,
  today: string,
) {
  const open = openFollowUps.filter(counts(off)).map((f) => ({ ...f, days: daysBetween(today, f.dueOn) }));
  const ended = finished.filter(counts(off));
  const people = members.map(({ id, name, here }) => ({
    id,
    name,
    here,
    due: open.filter(({ assigneeId }) => assigneeId === id),
    usually: median(ended.filter(({ assigneeId }) => assigneeId === id).map(({ days }) => days)),
  }));
  return {
    late: open.filter(({ days }) => days < 0).length,
    open: open.length,
    people: people.filter(({ due, here, usually }) => due.length > 0 || (here && usually !== null)),
  };
}

const [BACK, AHEAD] = [7, 14];
const STEP = 7;
const WIDEST = 21;
const percentAt = (days: number) => ((Math.min(AHEAD, Math.max(-BACK, days)) + BACK) / (BACK + AHEAD)) * 100;
export const TODAY_AT = percentAt(0);

/** Where each day stands on a line. What lies further off waits at the edge, what shares a place moves aside. */
export function placesOn(all: number[]) {
  const places = all.map((days) => ({ days, left: percentAt(days) }));
  return places.map(({ days, left }, i) => {
    const before = places.slice(0, i).filter((other) => other.left === left).length;
    const together = places.filter((other) => other.left === left).length;
    const step = Math.min(STEP, WIDEST / Math.max(1, together - 1)) * (left === 100 ? -1 : 1);
    return { days, left, aside: before * step || 0 };
  });
}

export function standing(partners: Partner[], off: Off) {
  const within = (status: Status, programme: Programme) => partners.filter((p) => p[programme] === status).length;
  const row = (status: Status) =>
    Object.fromEntries(PROGRAMMES.map((programme) => [programme, within(status, programme)]));
  return {
    active: partners.filter((partner) => on(off).some((programme) => partner[programme] === 'active')).length,
    by: Object.fromEntries(STATUSES.map((status) => [status, row(status)])) as Record<
      Status,
      Record<Programme, number>
    >,
  };
}

export type Outcome = Place & Counts & { conversations: number; months: (Counts & { month: string })[] };

/** An MC counts by MC and an LC by LC, next to partners of the other kind. The total takes every host once. */
export function outcomes(
  { hosts, conversations, months }: Insights,
  partners: Partner[],
  type: 'mc' | 'lc',
  off: Off,
  offices: Network,
) {
  const eps = (from: Insights['hosts'], within: string[]) => {
    const all = addUp(from.map((host) => host.months));
    const [applied = 0, approved = 0, realized = 0] = STAGES.map((stage) => count(all, stage, within, on(off)));
    return { applied, approved, realized };
  };
  const ids = new Set([...partners.map(({ id }) => id), ...hosts.map((host) => (type === 'mc' ? host.mcId : host.id))]);
  const talked = conversations.filter(counts(off));
  const rows = [...ids].map((id): Outcome => {
    const own = hosts.filter((host) => host.id === id || host.mcId === id);
    return {
      ...placeOf(id, offices),
      ...eps(own, months),
      conversations: sum(talked.filter(({ partnerId }) => partnerId === id).map((one) => one.count)),
      months: months.map((month) => ({ month, ...eps(own, [month]) })),
    };
  });
  return {
    ...eps(hosts, months),
    rows: rows.sort((a, b) => b.approved - a.approved || b.applied - a.applied || a.name.localeCompare(b.name)),
  };
}

export function talks({ conversations, months }: Insights, off: Off, offices: Network) {
  const byPartner = Map.groupBy(conversations.filter(counts(off)), ({ partnerId }) => partnerId);
  const rows = [...byPartner].map(([id, ones]) => ({
    ...placeOf(id, offices),
    total: sum(ones.map((one) => one.count)),
    byMonth: months.map((month) => sum(ones.filter((one) => one.month === month).map((one) => one.count))),
  }));
  rows.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  const [first, second] = rows;
  return {
    total: sum(rows.map(({ total }) => total)),
    /** Whoever is ahead of all others. */
    most: first && first.total > (second?.total ?? 0) ? first.name : null,
    rows,
  };
}
