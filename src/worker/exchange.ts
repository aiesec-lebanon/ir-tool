import { eq, or, sql } from 'drizzle-orm';
import { PROGRAMMES, type Programme, type Status } from '../shared/domain.ts';
import { addUp, count, type Months, monthsBack, NONE, type Stage } from '../shared/exchange.ts';
import * as t from './db/schema.ts';
import type { Sender, Sent } from './expa.ts';
import type { Db } from './office-store.ts';

export type Job = { month: string; stage: Stage };
export type Tally = Record<string, { mcId: number } & Record<Programme, number>>;

export function addTo(tally: Tally, sent: Sent[]): Tally {
  const sum = { ...tally };
  for (const { hostId, hostMcId, programme } of sent) {
    const host = sum[hostId] ?? { mcId: hostMcId, gv: 0, gta: 0, gte: 0 };
    sum[hostId] = { ...host, [programme]: host[programme] + 1 };
  }
  return sum;
}

// Writes only hosts whose numbers changed: the free plan counts rows.
export function saveMonths(db: Db, answered: (Job & { tally: Tally })[]) {
  if (answered.length === 0) return;
  const known = db.select().from(t.exchange).all();
  const hosts = new Map(known.map((host) => [host.hostId, host]));
  const changed = new Set<(typeof known)[number]>();
  for (const { month, stage, tally } of answered) {
    for (const [id, { mcId }] of Object.entries(tally)) {
      if (!hosts.has(Number(id))) hosts.set(Number(id), { hostId: Number(id), hostMcId: mcId, months: {} });
    }
    for (const host of hosts.values()) {
      for (const programme of PROGRAMMES) {
        const counts = host.months[month]?.[programme] ?? NONE;
        const now = tally[host.hostId]?.[programme] ?? 0;
        if (counts[stage] === now) continue;
        host.months[month] = { ...host.months[month], [programme]: { ...counts, [stage]: now } };
        changed.add(host);
      }
    }
  }
  for (const host of changed)
    db.insert(t.exchange).values(host).onConflictDoUpdate({ target: t.exchange.hostId, set: host }).run();
}

export function sentTo(db: Db, partnerId: number): Months {
  const rows = db
    .select({ months: t.exchange.months })
    .from(t.exchange)
    .where(or(eq(t.exchange.hostId, partnerId), eq(t.exchange.hostMcId, partnerId)))
    .all();
  return addUp(rows.map((row) => row.months));
}

export const approvedAt = (db: Db, partnerId: number) => count(sentTo(db, partnerId), 'approved', monthsBack(12));

export function refreshApproved(db: Db) {
  for (const { id, approved } of db.select().from(t.partnerships).all()) {
    const now = approvedAt(db, id);
    if (now !== approved) db.update(t.partnerships).set({ approved: now }).where(eq(t.partnerships.id, id)).run();
  }
}

export function drawPartners(db: Db, self: Sender) {
  const thisYear = monthsBack(12);
  const partners = Map.groupBy(db.select().from(t.exchange).all(), (host) =>
    self.type === 'mc' ? host.hostMcId : host.hostId,
  );
  for (const [id, hosts] of partners) {
    const months = addUp(hosts.map((host) => host.months));
    const approved = (programme: Programme, within: string[]) => count(months, 'approved', within, [programme]) > 0;
    const status = (programme: Programme): Status | null =>
      approved(programme, thisYear) ? 'active' : approved(programme, Object.keys(months)) ? 'paused' : null;
    const [gv, gta, gte] = PROGRAMMES.map(status);
    if (!gv && !gta && !gte) continue;
    const keep = (column: string) => sql.raw(`coalesce(${column}, excluded.${column})`);
    db.insert(t.partnerships)
      .values({ id, gv, gta, gte, createdAt: new Date() })
      .onConflictDoUpdate({
        target: t.partnerships.id,
        set: { gv: keep('gv'), gta: keep('gta'), gte: keep('gte') },
      })
      .run();
  }
}
