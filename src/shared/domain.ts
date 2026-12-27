export const PROGRAMMES = ['gv', 'gta', 'gte'] as const;
export const STATUSES = ['prospect', 'active', 'paused', 'inactive'] as const;
export const TYPES = ['call', 'meeting', 'message'] as const;
export const TOPICS = ['relationship', 'ep_case', 'partnership_deal'] as const;

export type Programme = (typeof PROGRAMMES)[number];
export type Status = (typeof STATUSES)[number];

export const MOST_NOTES = 4000;
export const MOST_WHAT = 80;
