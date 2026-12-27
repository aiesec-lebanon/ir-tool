export const PROGRAMMES = ['gv', 'gta', 'gte'] as const;
export const STATUSES = ['prospect', 'active', 'paused', 'inactive'] as const;
export const TYPES = ['call', 'meeting', 'message'] as const;
export const TOPICS = ['relationship', 'ep_case', 'partnership_deal'] as const;

export type Programme = (typeof PROGRAMMES)[number];
export type Status = (typeof STATUSES)[number];

export const BUG_STATUSES = ['new', 'looking', 'fixed', 'wont_fix'] as const;
export type BugStatus = (typeof BUG_STATUSES)[number];
export const isOpenBug = (status: BugStatus) => status === 'new' || status === 'looking';

export const MOST_NOTES = 4000;
export const MOST_WHAT = 80;
export const MOST_BUG = 3000;
export const MOST_PICTURE = 900_000;
export const BUGS_PER_DAY = 5;
/** An admin gets it as a link, so it has to be a page of this tool. */
export const REPORTED_PAGE = /^\/(o\/\d|choose)[\w/]*$/;
