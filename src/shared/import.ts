import { z } from 'zod';
import { day, newCommunication, newFollowUp } from './domain.ts';

export const MOST_ROWS = 2000;

/** A conversation has one open follow-up at most. */
export function oneOpen(followUps: { doneOn: string | null }[]) {
  return followUps.filter(({ doneOn }) => !doneOn).length <= 1;
}

/** Finished work comes along with its day, so a download can come back. */
const imported = newCommunication.omit({ followUp: true }).extend({
  followUps: z.array(newFollowUp.extend({ doneOn: day.nullable() })).refine(oneOpen),
});
export type ImportedTalk = z.infer<typeof imported>;
export const newImport = z.object({ talks: z.array(imported).min(1).max(MOST_ROWS) });

const NEXT = 'Next: ';

/** What makes it the same talk: its own words, or its next step when it has none. */
export const gist = (notes: string, what?: string) =>
  notes.replace(/(^|\n)Next: .*$/, '') || notes || (what ? withNext('', what) : '');

/** Everything a row says, whether its next step opened a follow-up or moved to the notes. */
export const allOf = (notes: string, what?: string) => (what && gist(notes) === notes ? withNext(notes, what) : notes);

/** A next step that opens no follow-up moves to the end of the notes. */
export function withNext(notes: string, what: string) {
  const next = NEXT + what + (/[.!?]$/.test(what) ? '' : '.');
  return notes ? `${notes}\n${next}` : next;
}
