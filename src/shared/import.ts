import { z } from 'zod';
import { day, newCommunication, newFollowUp } from './domain.ts';

export const MOST_ROWS = 2000;

/** Finished work keeps its day, so a download can come back. */
const imported = newCommunication.extend({
  followUp: newFollowUp.extend({ doneOn: day.nullable() }).nullable(),
});
export type ImportedTalk = z.infer<typeof imported>;
export const newImport = z.object({ rows: z.array(imported).min(1).max(MOST_ROWS) });

const NEXT = 'Next: ';

/** A next step that opens no follow-up moves to the end of the notes. */
export function withNext(notes: string, what: string) {
  const next = NEXT + what + (/[.!?]$/.test(what) ? '' : '.');
  return notes ? `${notes}\n${next}` : next;
}
