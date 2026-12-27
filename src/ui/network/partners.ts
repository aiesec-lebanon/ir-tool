import { PROGRAMMES, type Programme } from '../../shared/domain.ts';
import type { FollowUp, Partner } from '../api.ts';
import { network } from '../copy.ts';
import { ago, daysBetween } from '../days.ts';
import { fullName, type Network, type Place, placeOf } from '../offices.ts';
import { ringLabel, type Statuses } from '../ring/Ring.tsx';

export type PartnerView = Place & {
  statuses: Statuses;
  late: number | null;
  lastOn: string | null;
  approved: number;
};

/** All that a partner's picture shows, for a screen reader. */
export const aboutPartner = (partner: PartnerView, today: string) => {
  const talked = partner.lastOn ? ago(partner.lastOn, today) : network.neverTalked;
  return `${fullName(partner)}. ${talked}. ${ringLabel(partner.statuses, partner.late)}`;
};

/** Hides the arcs of a programme that is off, and partners with nothing else. */
export function viewsOf(
  partners: Partner[],
  followUps: FollowUp[],
  offices: Network,
  today: string,
  off: Programme[] = [],
): PartnerView[] {
  const late = new Map<number, number>();
  for (const { partnerId, dueOn } of followUps)
    late.set(partnerId, Math.max(late.get(partnerId) ?? Number.NEGATIVE_INFINITY, daysBetween(dueOn, today)));
  return partners.flatMap((partner) => {
    const statuses: Statuses = {};
    for (const programme of PROGRAMMES) {
      const status = partner[programme];
      if (status && !off.includes(programme)) statuses[programme] = status;
    }
    if (off.length > 0 && Object.keys(statuses).length === 0) return [];
    const { id, lastOn, approved } = partner;
    return [{ ...placeOf(id, offices), statuses, late: late.get(id) ?? null, lastOn, approved }];
  });
}

export const COLUMNS = ['partner', ...PROGRAMMES, 'lastTalked', 'approved'] as const;
export type Column = (typeof COLUMNS)[number];
export type Sort = Column | `-${Column}`;
export const isSort = (text: string): text is Sort =>
  COLUMNS.some((column) => text === column || text === `-${column}`);

const STANDING = ['active', 'prospect', 'paused', 'inactive'];
const standing =
  (programme: Programme) =>
  ({ statuses }: PartnerView) =>
    STANDING.indexOf(statuses[programme] ?? '') >>> 0;

// The way round that people look for first: open work, longest silence, most approved.
const FIRST: Record<Exclude<Column, 'partner'>, (partner: PartnerView) => number> = {
  gv: standing('gv'),
  gta: standing('gta'),
  gte: standing('gte'),
  lastTalked: ({ lastOn }) => (lastOn ? Date.parse(lastOn) : 0),
  approved: ({ approved }) => -approved,
};
const byName = (a: PartnerView, b: PartnerView) =>
  a.name.localeCompare(b.name) || (a.country ?? '').localeCompare(b.country ?? '');

export const lateFirst = (partners: PartnerView[]) =>
  sorted(partners, 'lastTalked').sort((a, b) => (b.late ?? -Infinity) - (a.late ?? -Infinity) || 0);

export function sorted(partners: PartnerView[], sort: Sort): PartnerView[] {
  const turn = sort.startsWith('-') ? -1 : 1;
  const column = sort.replace('-', '') as Column;
  if (column === 'partner') return partners.toSorted((a, b) => turn * byName(a, b));
  const rank = FIRST[column];
  return partners.toSorted((a, b) => turn * (rank(a) - rank(b)) || byName(a, b));
}
