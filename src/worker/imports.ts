import { and, count, desc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import { gist, type ImportedTalk } from '../shared/import.ts';
import * as t from './db/schema.ts';
import type { Db } from './office-store.ts';

// An import is known by its moment. Partners it adds carry the same one, so it can take them back.

export function importsOf(db: Db) {
  const { importId } = t.communications;
  return db
    .select({ importId, size: count() })
    .from(t.communications)
    .where(isNotNull(importId))
    .groupBy(importId)
    .orderBy(desc(importId))
    .all()
    .map(({ importId, size }) => ({ id: importId ?? 0, size }));
}

const key = (partnerId: number, day: string, words: string) => `${partnerId} ${day} ${words}`;

/** Leaves out what is here already, and what the sheet says twice. */
export function withoutKnown(db: Db, talks: ImportedTalk[]): ImportedTalk[] {
  const { partnerId, occurredOn, notes, id } = t.communications;
  const known = db
    .select({ partnerId, occurredOn, notes, what: t.followUps.what })
    .from(t.communications)
    .leftJoin(t.followUps, eq(t.followUps.communicationId, id))
    .all();
  const here = new Set(known.map((k) => key(k.partnerId, k.occurredOn, gist(k.notes, k.what ?? undefined))));
  const said = new Set<string>();
  return talks.filter((talk) => {
    const { what } = talk.followUp ?? {};
    const whole = key(talk.partnerId, talk.occurredOn, `${talk.notes}\n${what ?? ''}`);
    if (said.has(whole) || here.has(key(talk.partnerId, talk.occurredOn, gist(talk.notes, what)))) return false;
    said.add(whole);
    return true;
  });
}

export function addTalks(db: Db, importId: number, authorId: number, talks: ImportedTalk[]) {
  const createdAt = new Date(importId);
  const at = sql.placeholder;
  const addTalk = db
    .insert(t.communications)
    .values({
      ...{ partnerId: at('partnerId'), type: at('type'), topic: at('topic'), programme: at('programme') },
      ...{ occurredOn: at('occurredOn'), notes: at('notes'), authorId, importId, createdAt },
    })
    .returning({ id: t.communications.id })
    .prepare();
  for (const { followUp, ...talk } of talks) {
    const { id } = addTalk.get(talk);
    if (!followUp) continue;
    const { doneOn, ...next } = followUp;
    const completedAt = doneOn ? new Date(doneOn) : null;
    db.insert(t.followUps)
      .values({ ...next, communicationId: id, completedAt, createdAt: new Date(talk.occurredOn) })
      .run();
  }
}

/** The partners whose talks went. */
export function removeTalks(db: Db, importId: number): Set<number> {
  const gone = db
    .delete(t.communications)
    .where(eq(t.communications.importId, importId))
    .returning({ partnerId: t.communications.partnerId })
    .all();
  return new Set(gone.map(({ partnerId }) => partnerId));
}

/** Only those the import added, and nobody has used since. */
export function removeEmptyPartners(db: Db, importId: number) {
  const { createdAt, lastOn, gv, gta, gte } = t.partnerships;
  const unused = [lastOn, gv, gta, gte].map((column) => isNull(column));
  db.delete(t.partnerships)
    .where(and(eq(createdAt, new Date(importId)), ...unused))
    .run();
}
