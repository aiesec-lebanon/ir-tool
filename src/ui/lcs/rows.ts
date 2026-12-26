import type { Programme } from '../../shared/domain.ts';
import type { FollowUp, Overview } from '../api.ts';
import { lateOnes } from '../network/headline.ts';
import { RINGS, ringOf } from '../network/orbit.ts';
import { type PartnerView, viewsOf } from '../network/partners.ts';
import { type Network, placeOf } from '../offices.ts';

type Answers = Overview['offices'];
export type Row = {
  id: number;
  name: string;
  state: 'used' | 'unused' | 'failed';
  partners: PartnerView[];
  /** The same partners by ring, this week first. */
  rings: PartnerView[][];
};
export type LateOne = FollowUp & { officeId: number };

export function rowsOf(answers: Answers, offices: Network, today: string, off: Programme[]): Row[] {
  const since = new Map<number, string>();
  for (const { officeId, dueOn } of lateIn(answers, offices, today))
    if (!since.has(officeId)) since.set(officeId, dueOn);
  return answers
    .map(({ id, home }): Row => {
      const partners = home ? viewsOf(home.partners, home.openFollowUps, offices, today, off).sort(lateThenRecent) : [];
      return {
        id,
        name: placeOf(id, offices).name,
        state: !home ? 'failed' : home.members.length === 0 ? 'unused' : 'used',
        partners,
        rings: Array.from({ length: RINGS }, (_, ring) =>
          partners.filter(({ lastOn }) => ringOf(lastOn, today) === ring),
        ),
      };
    })
    .sort((a, b) => (since.get(a.id) ?? today).localeCompare(since.get(b.id) ?? today) || a.name.localeCompare(b.name));
}

export const lateIn = (answers: Answers, offices: Network, today: string): LateOne[] =>
  answers
    .flatMap(({ id, home }) => lateOnes(home?.openFollowUps ?? [], today).map((one) => ({ ...one, officeId: id })))
    .sort(
      (a, b) =>
        a.dueOn.localeCompare(b.dueOn) ||
        placeOf(a.officeId, offices).name.localeCompare(placeOf(b.officeId, offices).name) ||
        a.id - b.id,
    );

const daysLate = ({ late }: PartnerView) => Math.max(0, late ?? 0);
const lateThenRecent = (a: PartnerView, b: PartnerView) =>
  daysLate(b) - daysLate(a) || (b.lastOn ?? '').localeCompare(a.lastOn ?? '') || a.name.localeCompare(b.name);
