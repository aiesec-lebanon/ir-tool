import { env, exports } from 'cloudflare:workers';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { pathHere, type Session } from '../../src/worker/auth.ts';
import { loadDirectory } from '../../src/worker/directory.ts';
import { fetchPerson, outgoingPage, placeName } from '../../src/worker/expa.ts';
import { storeFor } from '../../src/worker/stores.ts';
import { lc, mc, PEOPLE } from '../fake-expa/world.ts';

const SITE = 'https://ir.test';
const jar = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .join('; ');
const go = (path: string, cookie = '') =>
  exports.default.fetch(SITE + path, { headers: { cookie }, redirect: 'manual' });
const where = (response: Response) => response.headers.get('location') ?? '';

async function begin(to = '/') {
  const login = await go(`/api/auth/login?to=${encodeURIComponent(to)}`);
  return { state: new URL(where(login)).searchParams.get('state') ?? '', cookie: jar(login), login };
}
async function signIn(code: string, to = '/') {
  const { state, cookie } = await begin(to);
  return go(`/api/auth/callback?code=${code}&state=${state}`, cookie);
}
const me = async (response: Response) =>
  (await exports.default.fetch(`${SITE}/api/me`, { headers: { cookie: jar(response) } })).json<Session>();

afterEach(() => vi.restoreAllMocks());

describe('signing in', () => {
  it.each([
    ['omar', 'the MCM IM of the MC that runs the tool', true],
    ['lina', 'another MCVP there', false],
    ['nour', 'the MCP of another MC', false],
  ])('knows %s, %s, as an admin: %s', async (person, _, admin) => {
    expect(await me(await signIn(person))).toMatchObject({ admin });
  });

  it.each([
    ['lina', [mc('Lebanon')]],
    ['omar', [mc('Lebanon')]],
    ['maya', [mc('Lebanon')]],
    ['yara', [lc('Beirut')]],
    ['rami', [lc('Beirut')]],
    ['dana', [lc('Byblos')]],
    ['ziad', [lc('Saida')]],
    ['hala', [lc('Tripoli')]],
    ['karim', []],
    ['nour', [mc('Egypt')]],
    ['sara', [1629]],
    ['aiko', [1626]],
    ['jana', [mc('Czechia'), 1629]],
  ])('%s holds what counts', async (person, held) => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const response = await signIn(person, '/o/1');
    expect(response.status).toBe(302);
    expect(where(response)).toBe('/o/1');
    expect(await me(response)).toMatchObject({ id: PEOPLE[person]?.id, name: PEOPLE[person]?.name, held });
  });

  it('asks EXPA the way it wants to be asked', async () => {
    const { login } = await begin();
    const { origin, pathname, searchParams } = new URL(where(login));
    expect(origin + pathname).toBe(`${env.AIESEC_AUTH_URL}/authorize`);
    expect(Object.fromEntries(searchParams)).toEqual({
      response_type: 'code',
      client_id: env.AIESEC_CLIENT_ID,
      redirect_uri: `${SITE}/api/auth/callback`,
      state: expect.stringMatching(/^[\w-]{36}$/),
    });
  });

  it('makes a member only where the person may change something', async () => {
    const members = async (id: number) =>
      (await storeFor(id, (await loadDirectory(env)).all).home()).members.map((member) => member.name);
    await signIn('rami');
    await signIn('nour');
    expect(await members(lc('Beirut'))).toContain('Rami Aoun');
    expect(await members(mc('Egypt'))).toEqual([]);
  });

  it('refuses a wrong, used, missing or old state', async () => {
    const { state, cookie } = await begin();
    const callback = `/api/auth/callback?code=yara&state=${state}`;
    const refused = async (path: string, cookies: string) => {
      const response = await go(path, cookies);
      expect(where(response)).toBe('/signin?failed=1');
      expect(jar(response)).not.toMatch(/__Host-session=[^;]/);
    };
    await refused('/api/auth/callback?code=yara&state=other', cookie);
    await refused('/api/auth/callback?code=yara', cookie);
    await refused(`/api/auth/callback?state=${state}`, cookie);
    await refused(callback, '');
    const used = await go(callback, cookie);
    expect(where(used)).toBe('/');
    await refused(callback, jar(used));
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 11 * 60_000);
    await refused(callback, cookie);
  });

  it.each([
    '//evil.test',
    'https://evil.test',
    '/\\evil.test',
    '/\t/evil.test',
    '/.//evil.test',
    '/x/..//evil.test',
    '/%2e//evil.test',
    '/./\\evil.test',
    'javascript:alert(1)',
    '/api/auth/login',
    '',
  ])('never sends people to "%s"', async (to) => {
    expect(pathHere(to)).toBe('/');
    expect(where(await signIn('yara', to))).toBe('/');
  });
  it('goes back to the page someone came for', () => {
    expect(pathHere('/o/1481?view=list&log=1')).toBe('/o/1481?view=list&log=1');
  });

  it('fails kindly when EXPA breaks, and logs no code and no token', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(where(await signIn('broken'))).toBe('/signin?failed=1');
    expect(logged).toHaveBeenCalledOnce();
    expect(JSON.stringify(logged.mock.calls)).not.toMatch(/person-|broken|secret/);
  });

  it('never shows the token to the browser, and names nobody in the log', async () => {
    const logged = vi.spyOn(console, 'log').mockImplementation(() => {});
    const response = await signIn('karim');
    const seen = JSON.stringify([...response.headers]) + (await response.text());
    expect(decodeURIComponent(seen)).not.toContain('person-karim');
    expect(JSON.stringify(logged.mock.calls)).toContain(`TL at ${lc('Beirut')}`);
    expect(JSON.stringify(logged.mock.calls)).not.toMatch(/Karim|"id"/);
  });

  it('keeps the session where scripts and other sites cannot reach it', async () => {
    const session = (await signIn('yara')).headers.getSetCookie().find((cookie) => cookie.startsWith('__Host-session'));
    for (const rule of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/', 'Max-Age=86400'])
      expect(session).toContain(rule);
  });
});

describe('signing out', () => {
  const logout = (origin: string) =>
    exports.default.fetch(`${SITE}/api/auth/logout`, { method: 'POST', headers: { origin } });
  it('clears the session', async () => {
    const response = await logout(SITE);
    expect(response.status).toBe(204);
    expect(response.headers.getSetCookie()[0]).toMatch(/^__Host-session=;.*Max-Age=0/);
  });
  it('is not something another site can do', async () => {
    expect((await logout('https://evil.test')).status).toBe(403);
  });
});

describe('what EXPA says', () => {
  const position = (change: object) => ({
    status: 'active',
    start_date: '2020-01-01',
    end_date: null,
    role: { name: 'LCVP' },
    office: { id: '1' },
    ...change,
  });
  const today = new Date().toISOString().slice(0, 10);
  it.each([
    ['holds', {}, 1],
    ['holds on its last day', { end_date: today }, 1],
    ['holds without dates', { start_date: null, status: null }, 1],
    ['is over', { end_date: '2026-01-31' }, 0],
    ['is over, with a time', { end_date: '2026-01-31T00:00:00Z' }, 0],
    ['has not begun', { start_date: '2999-01-01' }, 0],
    ['was ended by hand', { status: 'terminated' }, 0],
  ])('a position %s', async (_, change, count) => {
    const currentPerson = { id: '5', full_name: null, current_positions: [position(change)] };
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ data: { currentPerson } }));
    const person = await fetchPerson(env.GIS_GRAPHQL_URL, 'token');
    expect(person.name).toBe('Person 5');
    expect(person.positions).toHaveLength(count);
  });
  it.each([
    ['Lebanon', 'Lebanon'],
    ['MC Lebanon', 'Lebanon'],
    ['AIESEC in LAU', 'LAU'],
    ['LC AUB (EXP)', 'AUB'],
    ['Lciudad', 'Lciudad'],
  ])('%s is called %s', (name, place) => expect(placeName(name)).toBe(place));
  it('is asked for a month up to its last second', async () => {
    const asked = vi.spyOn(globalThis, 'fetch');
    await outgoingPage(env, { id: 1, type: 'lc', mcId: 2 }, '2028-02', 'approved', 1);
    const { filters } = JSON.parse(String(asked.mock.calls[0]?.[1]?.body)).variables;
    expect(filters.date_approved).toEqual({ from: '2028-02-01', to: '2028-02-29T23:59:59Z' });
  });
});
