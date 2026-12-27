import { env, exports } from 'cloudflare:workers';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkHealth, NIGHTS, recordNight } from '../../src/worker/health.ts';
import worker from '../../src/worker/index.ts';
import { OFFICES } from '../fake-expa/world.ts';

const HOUR = 3_600_000;
const NOW = Date.parse('2026-12-27T09:00:00Z');
const night = (daysAgo: number, ok = true) => ({ at: Date.parse('2026-12-27T00:17:00Z') - daysAgo * 24 * HOUR, ok });
const nights = (...list: ReturnType<typeof night>[]) => env.DIRECTORY.put('nights', JSON.stringify(list));
const fortnight = Array.from({ length: NIGHTS }, (_, i) => night(NIGHTS - 1 - i));

beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => vi.restoreAllMocks());

describe('the health of the tool', () => {
  it('is ok when an office opens, EXPA signs people in, and the office list came in last night', async () => {
    await nights(...fortnight);
    const health = await checkHealth(env, NOW);
    expect(health).toMatchObject({ status: 'ok', checkedAt: NOW, lastListAt: night(0).at });
    expect(health.checks).toEqual({ databases: 'ok', signIn: 'ok', officeList: 'ok' });
    expect(health.nights).toHaveLength(NIGHTS);
    expect(health.nights.every(({ outcome }) => outcome === 'updated')).toBe(true);
    expect([health.nights[0]?.day, health.nights.at(-1)?.day]).toEqual(['2026-12-14', '2026-12-27']);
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
    expect(failed.nights.slice(-3).map(({ outcome }) => outcome)).toEqual(['updated', 'updated', 'failed']);
    await nights(night(1, false), night(0));
    expect(await checkHealth(env, NOW)).toMatchObject({ status: 'ok', checks: { officeList: 'ok' } });
  });

  it('has problems after a missed night, and does not count the nights before the first one', async () => {
    await nights(night(4), night(2));
    const { status, checks, nights: shown } = await checkHealth(env, NOW);
    expect([status, checks.officeList]).toEqual(['degraded', 'late']);
    expect(shown.slice(-6).map(({ outcome }) => outcome)).toEqual([
      ...['waiting', 'updated', 'missed', 'updated', 'missed', 'waiting'],
    ]);
    await env.DIRECTORY.delete('nights');
    expect(await checkHealth(env, NOW)).toMatchObject({
      status: 'ok',
      checks: { officeList: 'none' },
      nights: [],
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
    expect(Object.keys(JSON.parse(text))).toEqual(['status', 'checkedAt', 'checks', 'lastListAt', 'nights']);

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

describe('the night', () => {
  it('writes down whether the office list came in, and forgets old nights', async () => {
    await nights(...Array.from({ length: 40 }, (_, i) => night(40 - i)));
    await recordNight(env, true, NOW);
    const kept = await env.DIRECTORY.get<{ at: number; ok: boolean }[]>('nights', 'json');
    expect(kept).toHaveLength(NIGHTS + 1);
    expect(kept?.at(-1)).toEqual({ at: NOW, ok: true });

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('no', { status: 503 }));
    await worker.scheduled({} as ScheduledController, env);
    expect((await env.DIRECTORY.get<{ ok: boolean }[]>('nights', 'json'))?.at(-1)?.ok).toBe(false);
  });
});
