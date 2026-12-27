import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import type { App } from './auth.ts';
import { loadDirectory } from './directory.ts';
import { logError } from './log.ts';
import { storeFor } from './stores.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const FRESH_FOR = 60_000;
const DATABASE_WAIT = 3_000;
const EXPA_WAIT = 4_000;
// The list comes once a night. Two hours of slack.
const LATE_AFTER = 26 * HOUR;
export const DAYS = 14;
/** As in `cloudflare.config.ts`. */
const CHECK_EVERY = 15 * MINUTE;

type Night = { at: number; ok: boolean };
/** How often it was asked on a day, and how often a part did not answer. */
type Tally = { day: string; at: number; asked: number; databases: number; signIn: number };
type Day = { day: string; asked: number; failed: number };
type Outcome = 'ok' | 'part' | 'down' | 'missed' | 'waiting';

const dayOf = (at: number) => new Date(at).toISOString().slice(0, 10);
const read = async <T>(env: Env, key: 'nights' | 'tallies') => (await env.DIRECTORY.get<T[]>(key, 'json')) ?? [];
/** One more than is shown, so a day before the first of them is one without the tool. */
const keep = (env: Env, key: 'nights' | 'tallies', all: unknown[]) =>
  env.DIRECTORY.put(key, JSON.stringify(all.slice(-DAYS - 1)));

export const recordNight = async (env: Env, ok: boolean, now = Date.now()) =>
  keep(env, 'nights', [...(await read<Night>(env, 'nights')), { at: now, ok }]);

/** Adds what was just seen, unless somebody looked a moment ago. */
async function tally(env: Env, opens: boolean, signs: boolean, now: number): Promise<Tally[]> {
  const before = await read<Tally>(env, 'tallies');
  const last = before.at(-1);
  // A schedule is never on the second.
  if (last && now - last.at < CHECK_EVERY - MINUTE) return before;
  const today = last?.day === dayOf(now) ? last : { day: dayOf(now), asked: 0, databases: 0, signIn: 0 };
  const tallies = [
    ...before.filter(({ day }) => day !== today.day),
    {
      ...{ day: today.day, at: now, asked: today.asked + 1 },
      ...{ databases: today.databases + Number(!opens), signIn: today.signIn + Number(!signs) },
    },
  ];
  await keep(env, 'tallies', tallies);
  return tallies;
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

function lastDays(days: Day[], now: number): { day: string; outcome: Outcome; downFor: number }[] {
  const first = days[0]?.day ?? dayOf(now);
  return Array.from({ length: DAYS }, (_, i) => {
    const day = dayOf(now - (DAYS - 1 - i) * DAY);
    const that = days.findLast((one) => one.day === day);
    if (!that) return { day, downFor: 0, outcome: day < first || day === dayOf(now) ? 'waiting' : 'missed' };
    const { asked, failed } = that;
    const outcome = failed === 0 ? 'ok' : failed < asked ? 'part' : 'down';
    return { day, downFor: (failed * CHECK_EVERY) / MINUTE, outcome };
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
    read<Night>(env, 'nights').catch(() => null),
  ]);
  const tallies = await tally(env, opens, signs, now).catch((error) => {
    logError('health_tally', error);
    return [];
  });
  const daysOf = (part: 'databases' | 'signIn') =>
    lastDays(
      tallies.map(({ day, asked, [part]: failed }) => ({ day, asked, failed })),
      now,
    );
  const officeList = nights ? listState(nights, now) : 'unknown';
  const healthy = signs && (officeList === 'ok' || officeList === 'none');
  return {
    status: opens ? (healthy ? 'ok' : 'degraded') : 'down',
    checkedAt: now,
    checks: { databases: opens ? 'ok' : 'down', signIn: signs ? 'ok' : 'down', officeList },
    lastListAt: nights?.findLast(({ ok }) => ok)?.at ?? null,
    days: {
      databases: daysOf('databases'),
      signIn: daysOf('signIn'),
      officeList: lastDays(
        (nights ?? []).map(({ at, ok }) => ({ day: dayOf(at), asked: 1, failed: Number(!ok) })),
        now,
      ),
    },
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
