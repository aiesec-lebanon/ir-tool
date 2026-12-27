import { DurableObject } from 'cloudflare:workers';
import { and, asc, count, desc, eq, getTableColumns, inArray, isNull, lt, ne, sql } from 'drizzle-orm';
import { type DrizzleSqliteDODatabase, drizzle } from 'drizzle-orm/durable-sqlite';
import { migrate } from 'drizzle-orm/durable-sqlite/migrator';
import type { BugStatus, Programme, Status } from '../shared/domain.ts';
import { FIRST_MONTHS, monthsBack, STAGES } from '../shared/exchange.ts';
import type {
  CommunicationPatch,
  FollowUpPatch,
  ImportedTalk,
  NewCommunication,
  NewFollowUp,
} from '../shared/input.ts';
import { formerMember } from '../ui/copy.ts';
import { addBug, bugsOf, forgetOldBugs, type NewBug, pictureOf, sentEnough, setBugStatus } from './bugs.ts';
import migrations from './db/migrations/migrations.js';
import * as t from './db/schema.ts';
import {
  addTo,
  approvedAt,
  drawPartners,
  type Job,
  refreshApproved,
  saveMonths,
  sentTo,
  type Tally,
} from './exchange.ts';
import { outgoingPage, type Sender } from './expa.ts';
import { talksOf } from './export.ts';
import { addTalks, importsOf, removeEmptyPartners, removeTalks, withoutKnown } from './imports.ts';
import { insightsOf } from './insights.ts';
import { logError } from './log.ts';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
// The free plan allows 50 outside requests per run.
const PAGES_PER_RUN = 40;
const HERE_FOR = 60 * DAY;
const NAME_FADES_AFTER = 2 * 365 * DAY;
const WRITES_PER_MINUTE = 60;
// Conversations and follow-ups of one office. All offices share 100,000 rows a day.
const CHANGES_PER_DAY = 10_000;
export const SLOW_DOWN = 'slow_down';

// Spread over two hours, so EXPA never sees every office at once.
const nextNight = (officeId: number) => Math.floor(Date.now() / DAY + 1) * DAY + HOUR + (officeId % 7200) * 1000;

type SyncState = {
  lastOkAt: number | null;
  error: string | null;
  jobs: Job[];
  page: number;
  tally: Tally;
};
const IDLE: SyncState = { lastOkAt: null, error: null, jobs: [], page: 1, tally: {} };

export type Db = DrizzleSqliteDODatabase<typeof t>;
export type Home = ReturnType<typeof readHome>;
type Kept = { version: string; home: Home; today: { day: number; changes: number } };

export class OfficeStore extends DurableObject<Env> {
  private readonly db: Db;
  // In memory, because someone who hurries keeps the object awake.
  private recent = { minute: 0, writes: new Map<number, number>() };

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.db = drizzle(ctx.storage, { schema: t, casing: 'snake_case' });
    ctx.blockConcurrencyWhile(() => migrate(this.db, migrations));
  }

  async enter(self: Sender, person: { id: number; name: string }) {
    this.change(null, () => {
      this.ctx.storage.kv.put('self', self);
      const member = { ...person, lastSeenAt: new Date() };
      this.db.insert(t.members).values(member).onConflictDoUpdate({ target: t.members.id, set: member }).run();
    });
    // Missing at the first sign-in, and when Cloudflare gave up on a night that kept failing.
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now());
  }

  ping() {
    return this.db.get(sql`select 1`) !== undefined;
  }

  // Kept ready in one row, because the free plan counts rows. A new release draws it again.
  home(): Home {
    const kept = this.ctx.storage.kv.get<Kept>('home');
    return kept?.version === this.env.VERSION.id ? kept.home : this.change(null, () => {});
  }

  partner(partnerId: number, limit = 12) {
    const { id, partnerId: withPartner, occurredOn } = t.communications;
    const newest = [desc(occurredOn), desc(id)] as const;
    const ours = eq(withPartner, partnerId);
    const communications = this.db
      .select()
      .from(t.communications)
      .where(ours)
      .orderBy(...newest)
      .limit(limit)
      .all();
    // A query takes 100 values at most, so the ids stay inside it.
    const shown = this.db
      .select({ id })
      .from(t.communications)
      .where(ours)
      .orderBy(...newest)
      .limit(limit);
    const followUps = this.db.select().from(t.followUps).where(inArray(t.followUps.communicationId, shown)).all();
    return {
      total: this.db.select({ all: count() }).from(t.communications).where(ours).get()?.all ?? 0,
      communications: communications.map((c) => ({
        ...c,
        followUps: followUps.filter((f) => f.communicationId === c.id),
      })),
      months: sentTo(this.db, partnerId),
    };
  }

  insights(months: number) {
    return insightsOf(this.db, months);
  }

  log(authorId: number, { followUp, ...communication }: NewCommunication) {
    if (followUp && !this.isMember(followUp.assigneeId)) return { error: 'assignee_not_member' as const };
    return this.change(authorId, () => {
      this.addPartner(communication.partnerId);
      const { id } = this.db
        .insert(t.communications)
        .values({ ...communication, authorId, createdAt: new Date() })
        .returning({ id: t.communications.id })
        .get();
      if (followUp) this.addFollowUp(id, followUp);
      this.refreshLastOn(communication.partnerId);
    });
  }

  changeCommunication(by: number, id: number, { followUp, ...changes }: CommunicationPatch) {
    if (followUp && !this.isMember(followUp.assigneeId)) return { error: 'assignee_not_member' as const };
    const before = this.db.select().from(t.communications).where(eq(t.communications.id, id)).get();
    if (!before) return { error: 'not_found' as const };
    const open = this.openFollowUp(id);
    return this.change(by, () => {
      const { partnerId } = { ...before, ...changes };
      this.addPartner(partnerId);
      if (Object.keys(changes).length > 0)
        this.db.update(t.communications).set(changes).where(eq(t.communications.id, id)).run();
      if (followUp === null && open) this.db.delete(t.followUps).where(eq(t.followUps.id, open.id)).run();
      if (followUp && open) this.db.update(t.followUps).set(followUp).where(eq(t.followUps.id, open.id)).run();
      if (followUp && !open) this.addFollowUp(id, followUp);
      this.refreshLastOn(before.partnerId);
      this.refreshLastOn(partnerId);
    });
  }

  updateFollowUp(by: number, id: number, { done, ...changes }: FollowUpPatch) {
    if (changes.assigneeId && !this.isMember(changes.assigneeId)) return { error: 'assignee_not_member' as const };
    const known = this.db.select().from(t.followUps).where(eq(t.followUps.id, id)).get();
    if (!known) return { error: 'not_found' as const };
    const open = this.openFollowUp(known.communicationId);
    if (done === false && open && open.id !== id) return { error: 'another_open' as const };
    const set = { ...changes, ...(done === undefined ? {} : { completedAt: done ? new Date() : null }) };
    return this.change(by, () => this.db.update(t.followUps).set(set).where(eq(t.followUps.id, id)).run());
  }

  setStatus(by: number, partnerId: number, programme: Programme, status: Status | null) {
    return this.change(by, () => {
      this.addPartner(partnerId);
      const set = { [programme]: status };
      this.db.update(t.partnerships).set(set).where(eq(t.partnerships.id, partnerId)).run();
    });
  }

  deleteCommunication(by: number, id: number) {
    return this.change(by, () => {
      const [gone] = this.db
        .delete(t.communications)
        .where(eq(t.communications.id, id))
        .returning({ partnerId: t.communications.partnerId })
        .all();
      if (gone) this.refreshLastOn(gone.partnerId);
    });
  }

  removePartner(by: number, id: number) {
    return this.change(by, () => this.db.delete(t.partnerships).where(eq(t.partnerships.id, id)).run());
  }

  talks() {
    return talksOf(this.db);
  }

  imports() {
    return importsOf(this.db);
  }

  import(authorId: number, talks: ImportedTalk[]) {
    if (!talks.every(({ followUps }) => followUps.every(({ assigneeId }) => this.isMember(assigneeId))))
      return { error: 'assignee_not_member' as const };
    const id = Math.max(Date.now(), (this.imports()[0]?.id ?? 0) + 1);
    const fresh = withoutKnown(this.db, talks);
    const size = fresh.reduce((sum, { followUps }) => sum + 1 + followUps.length, 0);
    const add = () => {
      const partners = new Set(fresh.map(({ partnerId }) => partnerId));
      for (const partnerId of partners) this.addPartner(partnerId, new Date(id));
      addTalks(this.db, id, authorId, fresh);
      for (const partnerId of partners) this.refreshLastOn(partnerId);
    };
    const home = this.change(authorId, add, size);
    return { ...home, imported: { id, added: fresh.length, already: talks.length - fresh.length } };
  }

  takeBack(by: number, importId: number) {
    return this.change(by, () => {
      for (const partnerId of removeTalks(this.db, importId)) this.refreshLastOn(partnerId);
      removeEmptyPartners(this.db, importId);
    });
  }

  bugs(by: number | null) {
    return bugsOf(this.db, by);
  }

  reportBug(bug: NewBug) {
    if (sentEnough(this.db, bug.reporterId)) return { error: 'enough_today' as const };
    this.change(bug.reporterId, () => addBug(this.db, bug));
    return { sent: true };
  }

  setBugStatus(by: number, id: number, status: BugStatus) {
    this.change(by, () => setBugStatus(this.db, id, status));
    return bugsOf(this.db, null);
  }

  bugPicture(id: number) {
    return pictureOf(this.db, id);
  }

  override async alarm() {
    const self = this.ctx.storage.kv.get<Sender>('self');
    if (!self) return;
    let state: SyncState = { ...(this.ctx.storage.kv.get<SyncState>('sync') ?? IDLE), error: null };
    if (state.jobs.length === 0) {
      const months = monthsBack(state.lastOkAt ? 2 : FIRST_MONTHS);
      state = { ...state, jobs: months.flatMap((month) => STAGES.map((stage) => ({ month, stage }))) };
    }
    const answered: (Job & { tally: Tally })[] = [];
    try {
      for (let asked = 0; asked < PAGES_PER_RUN && state.jobs[0]; asked++) {
        const [job, ...rest] = state.jobs;
        const { sent, done } = await outgoingPage(this.env, self, job.month, job.stage, state.page);
        const tally = addTo(state.tally, sent);
        if (done) answered.push({ ...job, tally });
        state = done ? { ...state, jobs: rest, page: 1, tally: {} } : { ...state, page: state.page + 1, tally };
      }
    } catch (error) {
      state = { ...state, error: logError('sync_failed', error, { officeId: self.id }) };
    }
    const finished = state.jobs.length === 0;
    this.change(null, () => {
      this.fadeNames();
      forgetOldBugs(this.db);
      saveMonths(this.db, answered);
      if (finished && !state.lastOkAt) drawPartners(this.db, self);
      if (finished) refreshApproved(this.db);
      this.ctx.storage.kv.put('sync', finished ? { ...state, lastOkAt: Date.now() } : state);
    });
    await this.ctx.storage.setAlarm(state.error ? Date.now() + HOUR : finished ? nextNight(self.id) : Date.now());
  }

  // The only way to write: all or nothing, and the home row follows. `by` is null for what nobody asked for.
  private change(by: number | null, write: () => void, size = by === null ? 0 : 1): Home {
    if (by !== null) this.countWrite(by);
    return this.ctx.storage.transactionSync(() => {
      const today = this.countToday(size);
      write();
      const home = readHome(this.db, this.ctx.storage.kv.get<SyncState>('sync') ?? IDLE);
      this.ctx.storage.kv.put<Kept>('home', { version: this.env.VERSION.id, home, today });
      return home;
    });
  }

  private countWrite(by: number) {
    const minute = Math.floor(Date.now() / 60_000);
    if (this.recent.minute !== minute) this.recent = { minute, writes: new Map() };
    const writes = (this.recent.writes.get(by) ?? 0) + 1;
    if (writes > WRITES_PER_MINUTE) throw new Error(SLOW_DOWN);
    this.recent.writes.set(by, writes);
  }

  // Kept in the home row, so counting costs no row of its own.
  private countToday(size: number): Kept['today'] {
    const day = Math.floor(Date.now() / DAY);
    const before = this.ctx.storage.kv.get<Kept>('home')?.today;
    const changes = (before?.day === day ? before.changes : 0) + size;
    if (size > 0 && changes > CHANGES_PER_DAY) throw new Error(SLOW_DOWN);
    return { day, changes };
  }

  private fadeNames() {
    const longGone = lt(t.members.lastSeenAt, new Date(Date.now() - NAME_FADES_AFTER));
    this.db
      .update(t.members)
      .set({ name: formerMember })
      .where(and(longGone, ne(t.members.name, formerMember)))
      .run();
  }

  private addPartner(id: number, createdAt = new Date()) {
    const known = this.db.select({ id: t.partnerships.id }).from(t.partnerships).where(eq(t.partnerships.id, id)).get();
    if (known) return;
    this.db
      .insert(t.partnerships)
      .values({ id, approved: approvedAt(this.db, id), createdAt })
      .run();
  }

  private openFollowUp(communicationId: number) {
    const isOpen = and(eq(t.followUps.communicationId, communicationId), isNull(t.followUps.completedAt));
    return this.db.select({ id: t.followUps.id }).from(t.followUps).where(isOpen).get();
  }

  private addFollowUp(communicationId: number, followUp: NewFollowUp) {
    this.db
      .insert(t.followUps)
      .values({ ...followUp, communicationId, createdAt: new Date() })
      .run();
  }

  private refreshLastOn(partnerId: number) {
    const newest = sql`(select max(occurred_on) from communications where partner_id = ${partnerId})`;
    this.db.update(t.partnerships).set({ lastOn: newest }).where(eq(t.partnerships.id, partnerId)).run();
  }

  private isMember(id: number) {
    return this.db.select({ id: t.members.id }).from(t.members).where(eq(t.members.id, id)).get() !== undefined;
  }
}

function readHome(db: Db, { lastOkAt, jobs, error }: SyncState) {
  const { createdAt, ...partner } = getTableColumns(t.partnerships);
  return {
    members: db
      .select()
      .from(t.members)
      .all()
      .map(({ id, name, lastSeenAt }) => ({ id, name, here: lastSeenAt.getTime() > Date.now() - HERE_FOR })),
    partners: db.select(partner).from(t.partnerships).all(),
    openFollowUps: db
      .select({
        id: t.followUps.id,
        what: t.followUps.what,
        dueOn: t.followUps.dueOn,
        assigneeId: t.followUps.assigneeId,
        partnerId: t.communications.partnerId,
        communicationId: t.followUps.communicationId,
        programme: t.communications.programme,
      })
      .from(t.followUps)
      .innerJoin(t.communications, eq(t.followUps.communicationId, t.communications.id))
      .where(isNull(t.followUps.completedAt))
      .orderBy(asc(t.followUps.dueOn))
      .all(),
    sync: { lastOkAt, left: jobs.length, failed: error !== null },
  };
}
