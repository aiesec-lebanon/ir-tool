import { count, eq, gte, inArray, sql } from 'drizzle-orm';
import { monthsBack } from '../shared/exchange.ts';
import * as t from './db/schema.ts';
import type { Db } from './office-store.ts';

const DAY = 86_400_000;

/** Counts only. Notes, and what a follow-up says, stay where they are. */
export function insightsOf(db: Db, period: number) {
  const months = monthsBack(period).reverse();
  const from = new Date(`${months[0]}-01`);
  const month = sql<string>`substr(${t.communications.occurredOn}, 1, 7)`;
  const { partnerId, programme } = t.communications;
  return {
    months,
    finished: db
      .select({
        assigneeId: t.followUps.assigneeId,
        programme,
        days: sql<number>`max(0, cast(round((${t.followUps.completedAt} - ${t.followUps.createdAt}) * 1.0 / ${DAY}) as integer))`,
      })
      .from(t.followUps)
      .innerJoin(t.communications, eq(t.followUps.communicationId, t.communications.id))
      .where(gte(t.followUps.completedAt, from))
      .all(),
    conversations: db
      .select({ partnerId, programme, month, count: count() })
      .from(t.communications)
      .where(inArray(month, months))
      .groupBy(partnerId, programme, month)
      .all(),
    hosts: db
      .select()
      .from(t.exchange)
      .all()
      .map(({ hostId, hostMcId, months: all }) => ({
        id: hostId,
        mcId: hostMcId,
        months: Object.fromEntries(Object.entries(all).filter(([each]) => months.includes(each))),
      }))
      .filter((host) => Object.keys(host.months).length > 0),
  };
}
