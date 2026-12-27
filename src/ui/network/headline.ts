import type { FollowUp, Home, Partner } from '../api.ts';
import { isDrawing } from '../sync.ts';

export type Says =
  | { kind: 'unused' | 'drawing' | 'ready' | 'empty' | 'later' }
  | { kind: 'late' | 'today'; count: number }
  | { kind: 'none'; quietest: Partner | null };

/** Whether anybody has written down a conversation yet. */
export const hasTalked = ({ partners }: Pick<Home, 'partners'>) => partners.some(({ lastOn }) => lastOn !== null);

/** The first of these that is true. */
export function headline(home: Home, followUps: FollowUp[], today: string): Says {
  if (home.members.length === 0) return { kind: 'unused' };
  if (isDrawing(home)) return { kind: 'drawing' };
  if (!hasTalked(home)) return { kind: home.partners.length > 0 ? 'ready' : 'empty' };
  const late = lateOnes(followUps, today).length;
  if (late > 0) return { kind: 'late', count: late };
  const due = followUps.filter((followUp) => followUp.dueOn === today).length;
  if (due > 0) return { kind: 'today', count: due };
  return followUps.length > 0 ? { kind: 'later' } : { kind: 'none', quietest: quietest(home.partners) };
}

export const lateOnes = (followUps: FollowUp[], today: string) => followUps.filter(({ dueOn }) => dueOn < today);

function quietest(partners: Partner[]): Partner | null {
  const talking = partners.filter(
    ({ gv, gta, gte, lastOn }) => lastOn && [gv, gta, gte].some((s) => s === 'active' || s === 'prospect'),
  );
  return talking.sort((a, b) => (a.lastOn ?? '').localeCompare(b.lastOn ?? '') || a.id - b.id)[0] ?? null;
}
