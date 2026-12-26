import { asc, eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { mcOf, type Offices } from '../shared/access.ts';
import { PROGRAMME, TOPIC, TYPE } from '../ui/copy.ts';
import * as t from './db/schema.ts';
import type { Db } from './office-store.ts';

// The import knows these names, so a download can come back.
const HEADERS = [
  ...['Date', 'Partner', 'How', 'About', 'For', 'Notes', 'By'],
  ...['Follow-up', 'Follow-up day', 'Follow-up person', 'Done on'],
];

/** One row per follow-up, or one for a conversation without any. */
export function talksOf(db: Db) {
  const { communications: talk, followUps: next } = t;
  const [author, assignee] = [alias(t.members, 'author'), alias(t.members, 'assignee')];
  return db
    .select({
      ...{ occurredOn: talk.occurredOn, partnerId: talk.partnerId, type: talk.type, topic: talk.topic },
      ...{ programme: talk.programme, notes: talk.notes, by: author.name },
      ...{ what: next.what, dueOn: next.dueOn, who: assignee.name, completedAt: next.completedAt },
    })
    .from(talk)
    .leftJoin(author, eq(author.id, talk.authorId))
    .leftJoin(next, eq(next.communicationId, talk.id))
    .leftJoin(assignee, eq(assignee.id, next.assigneeId))
    .orderBy(asc(talk.occurredOn), asc(talk.id), asc(next.id))
    .all();
}

// A leading ' makes a spreadsheet show a formula instead of running it.
const cell = (text: string) => `"${text.replace(/^(?='*[=+\-@])/, "'").replaceAll('"', '""')}"`;

export function csvOf(talks: ReturnType<typeof talksOf>, offices: Offices): string {
  const nameOf = (id: number) => {
    const { name, type } = offices.get(id) ?? { name: `${id}` };
    return type === 'lc' ? `${name}, ${mcOf(id, offices)?.name}` : name;
  };
  const rows = talks.map((talk) => [
    ...[talk.occurredOn, nameOf(talk.partnerId), TYPE[talk.type], TOPIC[talk.topic]],
    ...[talk.programme ? PROGRAMME[talk.programme] : '', talk.notes, talk.by ?? ''],
    ...[talk.what ?? '', talk.dueOn ?? '', talk.who ?? '', talk.completedAt?.toISOString().slice(0, 10) ?? ''],
  ]);
  // Excel reads names as UTF-8 only with this mark in front.
  return `\uFEFF${[HEADERS, ...rows].map((row) => row.map(cell).join(',')).join('\r\n')}`;
}
