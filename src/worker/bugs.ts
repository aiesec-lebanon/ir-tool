import { and, count, desc, eq, getTableColumns, gt, lt, sql } from 'drizzle-orm';
import { BUGS_PER_DAY, type BugStatus } from '../shared/domain.ts';
import * as t from './db/schema.ts';
import type { Db } from './office-store.ts';

const DAY = 24 * 60 * 60 * 1000;
const KEPT_FOR = 365 * DAY;
const MOST_SHOWN = 100;

export type NewBug = Omit<typeof t.bugs.$inferInsert, 'id' | 'status' | 'createdAt'>;

/** Open ones first. `by` is null for who reads them all. */
export function bugsOf(db: Db, by: number | null) {
  const { picture, reporterId, ...shown } = getTableColumns(t.bugs);
  return db
    .select({ ...shown, hasPicture: sql<number>`${picture} is not null` })
    .from(t.bugs)
    .where(by === null ? undefined : eq(reporterId, by))
    .orderBy(sql`${t.bugs.status} in ('fixed', 'wont_fix')`, desc(t.bugs.id))
    .limit(MOST_SHOWN)
    .all()
    .map((bug) => ({ ...bug, hasPicture: bug.hasPicture === 1 }));
}

export function sentEnough(db: Db, reporterId: number) {
  const today = and(eq(t.bugs.reporterId, reporterId), gt(t.bugs.createdAt, new Date(Date.now() - DAY)));
  return (db.select({ sent: count() }).from(t.bugs).where(today).get()?.sent ?? 0) >= BUGS_PER_DAY;
}

export const addBug = (db: Db, bug: NewBug) =>
  db
    .insert(t.bugs)
    .values({ ...bug, createdAt: new Date() })
    .run();

export const setBugStatus = (db: Db, id: number, status: BugStatus) =>
  db.update(t.bugs).set({ status }).where(eq(t.bugs.id, id)).run();

export const pictureOf = (db: Db, id: number) =>
  db.select({ picture: t.bugs.picture }).from(t.bugs).where(eq(t.bugs.id, id)).get()?.picture ?? null;

export const forgetOldBugs = (db: Db) =>
  db
    .delete(t.bugs)
    .where(lt(t.bugs.createdAt, new Date(Date.now() - KEPT_FOR)))
    .run();
