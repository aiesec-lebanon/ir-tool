import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import type { App } from './auth.ts';
import { loadDirectory } from './directory.ts';
import { logError } from './log.ts';
import { storeFor } from './stores.ts';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const FRESH_FOR = 60_000;
const DATABASE_WAIT = 3_000;
const EXPA_WAIT = 4_000;
// The list comes once a night. Two hours of slack.
const LATE_AFTER = 26 * HOUR;
export const NIGHTS = 14;
const KEY = 'nights';

type Night = { at: number; ok: boolean };
type Outcome = 'updated' | 'failed' | 'missed' | 'waiting';

const readNights = async (env: Env) => (await env.DIRECTORY.get<Night[]>(KEY, 'json')) ?? [];

/** One more than is shown, so a day before the first of them is one without the tool. */
export async function recordNight(env: Env, ok: boolean, now = Date.now()) {
  const nights = [...(await readNights(env)), { at: now, ok }];
  await env.DIRECTORY.put(KEY, JSON.stringify(nights.slice(-NIGHTS - 1)));
}

async function officeOpens(env: Env): Promise<boolean> {
  const { all, open } = await loadDirectory(env);
  const office = [...open.values()].find(({ type }) => type === 'mc');
  if (!office) return false;
  const tooLong = scheduler.wait(DATABASE_WAIT).then(() => false);
  return Promise.race([storeFor(office.id, all).ping(), tooLong]);
}

/** The page itself. `/oauth/authorize` answers 500 to anyone without a real client. */
async function signsIn(env: Env): Promise<boolean> {
  const url = new URL('/users/sign_in', env.AIESEC_AUTH_URL);
  const answer = await fetch(url, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(EXPA_WAIT) });
  return answer.status < 500;
}

function listState(nights: Night[], now: number) {
  const last = nights.at(-1);
  if (!last) return 'none';
  if (!last.ok) return 'failed';
  return now - last.at > LATE_AFTER ? 'late' : 'ok';
}

const dayOf = (at: number) => new Date(at).toISOString().slice(0, 10);

function shownNights(nights: Night[], now: number): { day: string; outcome: Outcome }[] {
  const first = dayOf(nights[0]?.at ?? now);
  return Array.from({ length: NIGHTS }, (_, i) => {
    const day = dayOf(now - (NIGHTS - 1 - i) * DAY);
    const that = nights.filter(({ at }) => dayOf(at) === day);
    if (that.length > 0) return { day, outcome: that.some(({ ok }) => ok) ? 'updated' : 'failed' };
    return { day, outcome: day < first || day === dayOf(now) ? 'waiting' : 'missed' };
  });
}

/** Everyone may read the answer: no names, no sizes, no causes. */
export async function checkHealth(env: Env, now = Date.now()) {
  const works = (check: Promise<boolean>, event: string) =>
    check.catch((error) => {
      logError(event, error);
      return false;
    });
  const [opens, signs, nights] = await Promise.all([
    works(officeOpens(env), 'health_databases'),
    works(signsIn(env), 'health_sign_in'),
    readNights(env).catch(() => null),
  ]);
  const officeList = nights ? listState(nights, now) : 'unknown';
  const healthy = signs && (officeList === 'ok' || officeList === 'none');
  return {
    status: opens ? (healthy ? 'ok' : 'degraded') : 'down',
    checkedAt: now,
    checks: { databases: opens ? 'ok' : 'down', signIn: signs ? 'ok' : 'down', officeList },
    lastListAt: nights?.findLast(({ ok }) => ok)?.at ?? null,
    nights: nights?.length ? shownNights(nights, now) : [],
  } as const;
}

let memory: Awaited<ReturnType<typeof checkHealth>> | null = null;
let askedAt = 0;

export const health = new Hono<App>().use(secureHeaders()).get('/', async (c) => {
  // While one request asks again, the others get the last answer.
  if (!memory || Date.now() - askedAt >= FRESH_FOR) {
    askedAt = Date.now();
    memory = await checkHealth(c.env);
  }
  return c.json(memory, memory.status === 'down' ? 503 : 200, { 'cache-control': 'no-store' });
});
