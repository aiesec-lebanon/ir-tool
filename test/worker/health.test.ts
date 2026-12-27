import { env, exports } from 'cloudflare:workers';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkHealth, DAYS, recordNight } from '../../src/worker/health.ts';
import worker from '../../src/worker/index.ts';
import { OFFICES } from '../fake-expa/world.ts';

const HOUR = 3_600_000;
const NOW = Date.parse('2026-12-27T09:00:00Z');
const night = (daysAgo: number, ok = true) => ({ at: Date.parse('2026-12-27T00:17:00Z') - daysAgo * 24 * HOUR, ok });
const nights = (...list: ReturnType<typeof night>[]) => env.DIRECTORY.put('nights', JSON.stringify(list));
const fortnight = Array.from({ length: DAYS }, (_, i) => night(DAYS - 1 - i));
const outcomes = (days: { outcome: string }[], n = DAYS) => days.slice(-n).map(({ outcome }) => outcome);

const scheduled = (at: string) => worker.scheduled({ scheduledTime: Date.parse(at) } as ScheduledController, env);

beforeEach(async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await env.DIRECTORY.delete('tallies');
});
afterEach(() => vi.restoreAllMocks());

describe('the health of the tool', () => {
  it('is ok when an office opens, EXPA signs people in, and the office list came in last night', async () => {
    await nights(...fortnight);
    const health = await checkHealth(env, NOW);
    expect(health).toMatchObject({ status: 'ok', checkedAt: NOW, lastListAt: night(0).at });
    expect(health.checks).toEqual({ databases: 'ok', signIn: 'ok', officeList: 'ok' });
    const { officeList } = health.days;
    expect(outcomes(officeList)).toEqual(Array(DAYS).fill('ok'));
    expect([officeList[0]?.day, officeList.at(-1)?.day]).toEqual(['2026-12-14', '2026-12-27']);
  });

  it('has problems when EXPA does not sign people in', async () => {
    await nights(...fortnight);
    const fetching = vi.spyOn(globalThis, 'fetch');
    for (const answer of [async () => new Response('', { status: 502 }), () => Promise.reject(new Error('timeout'))]) {
      fetching.mockImplementation(answer);
      expect(await checkHealth(env, NOW)).toMatchObject({
        status: 'degraded',
        checks: { signIn: 'down', databases: 'ok' },
      });
    }
  });

  it('has problems after a failed night, until one works', async () => {
    await nights(night(2), night(1), night(0, false));
    const failed = await checkHealth(env, NOW);
    expect(failed).toMatchObject({ status: 'degraded', checks: { officeList: 'failed' }, lastListAt: night(1).at });
    expect(outcomes(failed.days.officeList, 3)).toEqual(['ok', 'ok', 'down']);
    await nights(night(1, false), night(0));
    expect(await checkHealth(env, NOW)).toMatchObject({ status: 'ok', checks: { officeList: 'ok' } });
  });

  it('has problems after a missed night, and does not count the nights before the first one', async () => {
    await nights(night(4), night(2));
    const { status, checks, days } = await checkHealth(env, NOW);
    expect([status, checks.officeList]).toEqual(['degraded', 'late']);
    expect(outcomes(days.officeList, 6)).toEqual(['waiting', 'ok', 'missed', 'ok', 'missed', 'waiting']);
    await env.DIRECTORY.delete('nights');
    expect(await checkHealth(env, NOW)).toMatchObject({
      status: 'ok',
      checks: { officeList: 'none' },
      days: { officeList: Array(DAYS).fill({ outcome: 'waiting' }) },
    });
  });

  it('is down when no office opens', async () => {
    await nights(...fortnight);
    vi.spyOn(exports.OfficeStore, 'getByName').mockImplementation(() => {
      throw new Error('storage is gone');
    });
    expect(await checkHealth(env, NOW)).toMatchObject({ status: 'down', checks: { databases: 'down', signIn: 'ok' } });
  });

  it('is told to everyone, once a minute, with 503 only when it is down, and without names, sizes or causes', async () => {
    await nights(...fortnight);
    const ask = (method = 'GET') => exports.default.fetch('https://ir.test/api/health', { method });
    const response = await ask();
    expect([response.status, response.headers.get('cache-control')]).toEqual([200, 'no-store']);
    const text = await response.text();
    expect(OFFICES.filter(({ name }) => text.includes(name))).toEqual([]);
    expect(Object.keys(JSON.parse(text))).toEqual(['status', 'checkedAt', 'checks', 'lastListAt', 'days']);

    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('secret cause'));
    vi.spyOn(exports.OfficeStore, 'getByName').mockImplementation(() => {
      throw new Error('secret cause');
    });
    expect(await (await ask()).text()).toBe(text);
    const later = Date.now() + 61_000;
    vi.spyOn(Date, 'now').mockReturnValue(later);
    await Promise.all([ask(), ask(), ask()]);
    expect(fetch).toHaveBeenCalledTimes(1);
    const down = await ask('HEAD');
    expect([down.status, await down.text()]).toEqual([503, '']);
    expect(await (await ask()).text()).not.toContain('secret');
  });
});

describe('the last days', () => {
  const QUARTER = HOUR / 4;
  const signsIn = (works: boolean) =>
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('', { status: works ? 200 : 502 }));

  it('say for each part whether it worked, and for how long it did not', async () => {
    signsIn(true);
    await checkHealth(env, NOW - 48 * HOUR);
    signsIn(false);
    for (let i = 0; i < 3; i++) await checkHealth(env, NOW - 24 * HOUR + i * QUARTER);
    signsIn(true);
    await checkHealth(env, NOW - 24 * HOUR + 3 * QUARTER);
    signsIn(false);
    const { days } = await checkHealth(env, NOW);
    expect(outcomes(days.signIn, 4)).toEqual(['waiting', 'ok', 'part', 'down']);
    expect(days.signIn.at(-2)).toEqual({ day: '2026-12-26', outcome: 'part', downFor: 45 });
    expect(outcomes(days.databases, 4)).toEqual(['waiting', 'ok', 'ok', 'ok']);
  });

  it('count once in a quarter of an hour, however many ask', async () => {
    signsIn(false);
    for (let i = 0; i < 5; i++) await checkHealth(env, NOW + i * 60_000);
    const { days } = await checkHealth(env, NOW + QUARTER);
    expect(days.signIn.at(-1)?.downFor).toBe(30);
  });

  it('leave a gap where nobody looked, and end after a fortnight', async () => {
    signsIn(true);
    for (const ago of [20, 5, 4, 2, 0]) await checkHealth(env, NOW - ago * 24 * HOUR);
    const { days } = await checkHealth(env, NOW);
    expect(outcomes(days.signIn, 6)).toEqual(['ok', 'ok', 'missed', 'ok', 'missed', 'ok']);
    for (let ago = 30; ago >= 0; ago--) await checkHealth(env, NOW + (31 - ago) * 24 * HOUR);
    expect(await env.DIRECTORY.get<unknown[]>('tallies', 'json')).toHaveLength(DAYS + 1);
  });

  it('are filled by the schedule', async () => {
    await scheduled('2026-12-28T09:15:00Z');
    expect(await env.DIRECTORY.get('tallies', 'json')).toMatchObject([{ asked: 1, databases: 0, signIn: 0 }]);
  });
});

describe('the night', () => {
  it('writes down whether the office list came in, and forgets old nights', async () => {
    await nights(...Array.from({ length: 40 }, (_, i) => night(40 - i)));
    await recordNight(env, true, NOW);
    const kept = await env.DIRECTORY.get<{ at: number; ok: boolean }[]>('nights', 'json');
    expect(kept).toHaveLength(DAYS + 1);
    expect(kept?.at(-1)).toEqual({ at: NOW, ok: true });

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('no', { status: 503 }));
    await scheduled('2026-12-28T00:15:00Z');
    expect((await env.DIRECTORY.get<{ ok: boolean }[]>('nights', 'json'))?.at(-1)?.ok).toBe(false);
    expect(await env.DIRECTORY.get('tallies')).toBeNull();
  });
});
