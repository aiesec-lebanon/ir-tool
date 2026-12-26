import { FIRST_MONTHS, STAGES } from '../shared/exchange.ts';
import type { Home } from './api.ts';
import { sync as words } from './copy.ts';
import { ago, clock, longDay, today } from './days.ts';

// The numbers come every night. Two hours more, because not every office has its turn at once.
const FRESH_FOR = 26 * 3_600_000;

/** The month of the first sync that EXPA is asked for now. Nothing left means it has not begun. */
export const monthNow = (left: number) => FIRST_MONTHS + 1 - Math.ceil(left / STAGES.length || FIRST_MONTHS);

export const isDrawing = ({ members, sync }: Home) => members.length > 0 && sync.lastOkAt === null;

/** The day the numbers are from, if that is worth saying. */
export const staleSince = ({ lastOkAt }: Home['sync'], now = Date.now()) =>
  lastOkAt !== null && now - lastOkAt > FRESH_FOR ? longDay(today(new Date(lastOkAt))) : null;

/** "today at 03:02", where the reader is. */
export const syncedAt = (at: number, now: string) => words.at(ago(today(new Date(at)), now), clock(at));
