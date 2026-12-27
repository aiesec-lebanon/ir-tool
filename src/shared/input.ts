import { z } from 'zod';
import { MOST_BUG, MOST_NOTES, MOST_PICTURE, MOST_WHAT, PROGRAMMES, REPORTED_PAGE, TOPICS, TYPES } from './domain.ts';
import { MOST_ROWS, oneOpen } from './import.ts';

export const wholeId = z.coerce.number().int().positive();
export const day = z.iso.date();

const newFollowUp = z.object({
  what: z.string().trim().min(1).max(MOST_WHAT),
  dueOn: day,
  assigneeId: wholeId,
});

export type NewFollowUp = z.infer<typeof newFollowUp>;

export const newCommunication = z.object({
  partnerId: wholeId,
  type: z.enum(TYPES),
  topic: z.enum(TOPICS),
  programme: z.enum(PROGRAMMES).nullable(),
  occurredOn: day,
  notes: z.string().trim().max(MOST_NOTES),
  followUp: newFollowUp.nullable(),
});
export type NewCommunication = z.infer<typeof newCommunication>;

/** `followUp` left out keeps it, null drops the open one, an object changes or adds it. */
export const communicationPatch = newCommunication.partial().refine((p) => Object.keys(p).length > 0);
export type CommunicationPatch = z.infer<typeof communicationPatch>;

export const followUpPatch = z
  .object({ done: z.boolean(), dueOn: day, assigneeId: wholeId, what: z.string().trim().min(1).max(MOST_WHAT) })
  .partial()
  .refine((p) => Object.keys(p).length > 0);
export type FollowUpPatch = z.infer<typeof followUpPatch>;

/** The browser makes every picture a JPEG, which leaves out where it was taken. */
export const newBug = z.object({
  what: z.string().trim().min(1).max(MOST_BUG),
  page: z.string().max(200).regex(REPORTED_PAGE).optional(),
  picture: z
    .instanceof(File)
    .refine(({ size }) => size <= MOST_PICTURE)
    .optional(),
});

/** Finished work comes along with its day, so a download can come back. */
const imported = newCommunication.omit({ followUp: true }).extend({
  followUps: z.array(newFollowUp.extend({ doneOn: day.nullable() })).refine(oneOpen),
});
export type ImportedTalk = z.infer<typeof imported>;
export const newImport = z.object({ talks: z.array(imported).min(1).max(MOST_ROWS) });
