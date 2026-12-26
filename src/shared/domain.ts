import { z } from 'zod';

export const PROGRAMMES = ['gv', 'gta', 'gte'] as const;
export const STATUSES = ['prospect', 'active', 'paused', 'inactive'] as const;
export const TYPES = ['call', 'meeting', 'message'] as const;
export const TOPICS = ['relationship', 'ep_case', 'partnership_deal'] as const;

export type Programme = (typeof PROGRAMMES)[number];
export type Status = (typeof STATUSES)[number];

export const MOST_NOTES = 4000;
export const MOST_WHAT = 80;

export const wholeId = z.coerce.number().int().positive();
export const day = z.iso.date();

export const newFollowUp = z.object({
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
