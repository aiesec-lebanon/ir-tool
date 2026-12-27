import { PROGRAMMES, type Programme } from '../../shared/domain.ts';
import type { NewCommunication } from '../../shared/input.ts';
import type { FollowUp, Partner, Partnership } from '../api.ts';

export type Draft = {
  partnerId: number | null;
  type: NewCommunication['type'] | null;
  topic: NewCommunication['topic'] | null;
  programme: Programme | null;
  occurredOn: string;
  notes: string;
  /** A day, or 'nothing'. It has to be answered. */
  next: string | null;
  what: string;
  assigneeId: number;
};
export type Field = 'with' | 'how' | 'about' | 'next' | 'what';

export const NOTHING = 'nothing';
export const leadsOn = (draft: Draft) => draft.next !== null && draft.next !== NOTHING;

/** A saved conversation, opened again. */
export function draftOf(talk: Partnership['communications'][number], open: FollowUp | undefined, me: number): Draft {
  const { partnerId, type, topic, programme, occurredOn, notes } = talk;
  const next = open?.dueOn ?? NOTHING;
  return {
    ...{ partnerId, type, topic, programme, occurredOn, notes, next },
    what: open?.what ?? '',
    assigneeId: open?.assigneeId ?? me,
  };
}

/** The programme, if the partner has only one. */
export function onlyProgramme(partner: Partner | undefined): Programme | null {
  const [first, second] = PROGRAMMES.filter((programme) => partner?.[programme]);
  return first && !second ? first : null;
}

/** The programme goes with the partner, unless somebody chose another one. */
export function withPartner(draft: Draft, old: Partner | undefined, partnerId: number, partner: Partner | undefined) {
  const untouched = draft.programme === onlyProgramme(old);
  return { partnerId, programme: untouched ? onlyProgramme(partner) : draft.programme };
}

/** What is still to be answered, from top to bottom. */
export function missing(draft: Draft): Field[] {
  const answers: Record<Field, boolean> = {
    with: draft.partnerId !== null,
    how: draft.type !== null,
    about: draft.topic !== null,
    next: draft.next !== null,
    what: !leadsOn(draft) || draft.what.trim() !== '',
  };
  return (Object.keys(answers) as Field[]).filter((field) => !answers[field]);
}

export function toConversation(draft: Draft): NewCommunication | null {
  const { partnerId, type, topic, programme, occurredOn, notes, next, what, assigneeId } = draft;
  if (partnerId === null || !type || !topic || next === null || missing(draft).length > 0) return null;
  const followUp = next === NOTHING ? null : { what: what.trim(), dueOn: next, assigneeId };
  return { partnerId, type, topic, programme, occurredOn, notes: notes.trim(), followUp };
}

export const hasText = (draft: Draft) => draft.notes.trim() !== '' || (leadsOn(draft) && draft.what.trim() !== '');

// Named after the person too: the next one on this computer must not find it.
export const draftKey = (personId: number, officeId: number, about: number | string | null) =>
  `draft:${personId}:${officeId}:${about ?? 'new'}`;

export function keep(key: string, draft: Draft, start: Draft) {
  if (hasText(draft) && JSON.stringify(draft) !== JSON.stringify(start))
    sessionStorage.setItem(key, JSON.stringify(draft));
  else sessionStorage.removeItem(key);
}
export const isKept = (key: string) => sessionStorage.getItem(key) !== null;
export const forget = (key: string) => sessionStorage.removeItem(key);

/** A newer version may ask for more than the draft holds, so the start fills it up. */
export function pickUp(key: string, start: Draft): Draft {
  const kept = sessionStorage.getItem(key);
  return kept ? { ...start, ...(JSON.parse(kept) as Partial<Draft>) } : start;
}
