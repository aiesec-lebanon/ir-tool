import { sql } from 'drizzle-orm';
import { customType, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { BUG_STATUSES, PROGRAMMES, STATUSES, TOPICS, TYPES } from '../../shared/domain.ts';
import type { Months } from '../../shared/exchange.ts';

// One database per office, so no table says whose it is.

const moment = () => integer({ mode: 'timestamp_ms' });
const bytes = customType<{ data: ArrayBuffer }>({ dataType: () => 'blob' });
const status = () => text({ enum: STATUSES });

export const members = sqliteTable('members', {
  id: integer().primaryKey(),
  name: text().notNull(),
  lastSeenAt: moment().notNull(),
});

export const partnerships = sqliteTable('partnerships', {
  id: integer().primaryKey(),
  gv: status(),
  gta: status(),
  gte: status(),
  lastOn: text(),
  approved: integer().notNull().default(0),
  createdAt: moment().notNull(),
});

export const communications = sqliteTable(
  'communications',
  {
    id: integer().primaryKey(),
    partnerId: integer()
      .notNull()
      .references(() => partnerships.id, { onDelete: 'cascade' }),
    authorId: integer().notNull(),
    type: text({ enum: TYPES }).notNull(),
    topic: text({ enum: TOPICS }).notNull(),
    programme: text({ enum: PROGRAMMES }),
    occurredOn: text().notNull(),
    notes: text().notNull(),
    importId: integer(),
    createdAt: moment().notNull(),
  },
  (t) => [
    index('communications_by_partner').on(t.partnerId, t.occurredOn),
    index('communications_by_import').on(t.importId).where(sql`${t.importId} is not null`),
  ],
);

export const followUps = sqliteTable(
  'follow_ups',
  {
    id: integer().primaryKey(),
    communicationId: integer()
      .notNull()
      .references(() => communications.id, { onDelete: 'cascade' }),
    what: text().notNull(),
    assigneeId: integer().notNull(),
    dueOn: text().notNull(),
    completedAt: moment(),
    createdAt: moment().notNull(),
  },
  (t) => [
    index('follow_ups_open').on(t.dueOn).where(sql`${t.completedAt} is null`),
    index('follow_ups_by_communication').on(t.communicationId),
  ],
);

export const exchange = sqliteTable(
  'exchange',
  {
    hostId: integer().primaryKey(),
    hostMcId: integer().notNull(),
    months: text({ mode: 'json' }).$type<Months>().notNull(),
  },
  (t) => [index('exchange_by_mc').on(t.hostMcId)],
);

/** Only the MC that runs the tool has any. */
export const bugs = sqliteTable(
  'bugs',
  {
    id: integer().primaryKey(),
    reporterId: integer().notNull(),
    reporterName: text().notNull(),
    what: text().notNull(),
    page: text(),
    browser: text(),
    status: text({ enum: BUG_STATUSES }).notNull().default('new'),
    createdAt: moment().notNull(),
    picture: bytes(),
  },
  (t) => [index('bugs_by_reporter').on(t.reporterId)],
);
