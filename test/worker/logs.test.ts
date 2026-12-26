import { runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { followUpPatch, newCommunication } from '../../src/shared/domain.ts';
import routes from '../../src/worker/index.ts?raw';
import type { OfficeStore } from '../../src/worker/office-store.ts';
import { lc } from '../fake-expa/world.ts';
import { as, enter, store } from './people.ts';

const CAIRO = lc('Cairo');
// Each test breaks one of its own.
const whole = ['Tripoli', 'Saida', 'Byblos', 'Beirut', 'Zahle'].map(lc);
let office = 0;
const NOTE = 'Rana told me in confidence';
const TABLES = ['communications', 'follow_ups', 'partnerships', 'members', 'exchange'];

const next = { what: NOTE, dueOn: '2026-12-22', assigneeId: 1 };
const talk = {
  partnerId: CAIRO,
  type: 'call' as const,
  topic: 'partnership_deal' as const,
  programme: null,
  occurredOn: '2026-12-20',
  notes: NOTE,
};
const REQUESTS: [method: string, route: string, body?: Record<string, unknown>][] = [
  ['GET', '/home'],
  ['GET', '/overview'],
  ['GET', '/partners/:partnerId'],
  ['GET', '/insights'],
  ['PUT', '/partners/:partnerId/programmes/:programme', { status: 'active' }],
  ['POST', '/communications', { ...talk, followUp: next }],
  ['PATCH', '/communications/:id', { notes: NOTE, followUp: next }],
  ['DELETE', '/communications/:id'],
  ['GET', '/export'],
  ['GET', '/imports'],
  ['POST', '/imports', { talks: [{ ...talk, occurredOn: '2026-12-19', followUps: [{ ...next, doneOn: null }] }] }],
  ['DELETE', '/imports/:id'],
  ['DELETE', '/partners/:partnerId'],
  ['PATCH', '/follow-ups/:id', { what: NOTE }],
];
const address = (route: string) => {
  const path = route.replace(':partnerId', `${CAIRO}`).replace(':programme', 'gv').replace(':id', '1');
  return `/offices/${office}${path}${route === '/insights' ? '?months=12' : ''}`;
};

const logged: unknown[] = [];
const written = () => JSON.stringify(logged, (_, value) => (value instanceof Error ? `${value.stack}` : value));

beforeEach(async () => {
  logged.length = 0;
  for (const level of ['debug', 'log', 'info', 'warn', 'error'] as const)
    vi.spyOn(console, level).mockImplementation((...said) => void logged.push(...said));
  office = whole.pop() ?? 0;
  await enter(office, 1);
  const me = await as([office]);
  expect((await me('POST', address('/communications'), { ...talk, followUp: next })).status).toBe(201);
});
afterEach(() => void vi.restoreAllMocks());

const inTheObject = async (work: (object: OfficeStore, sql: SqlStorage) => void) =>
  runInDurableObject(await store(office), (object: OfficeStore, { storage }) => work(object, storage.sql));

/** Nothing can be written, nothing deleted, and `home` has to be drawn again. */
const stopWrites = () =>
  inTheObject((_, sql) => {
    for (const table of TABLES)
      for (const event of ['insert', 'update', 'delete'])
        sql.exec(
          `create trigger stop_${table}_${event} before ${event} on ${table} begin select raise(abort, 'broken'); end`,
        );
  });
const loseTables = () =>
  inTheObject((_, sql) => {
    for (const table of TABLES) sql.exec(`alter table ${table} rename to lost_${table}`);
  });

describe('a note', () => {
  it('is tried on every route there is', () => {
    const inCode = [...routes.matchAll(/\.(get|post|put|patch|delete)\(\s*'\/offices\/:officeId(\/[^']+)'/g)];
    const known = inCode.map(([, method, route]) => `${method?.toUpperCase()} ${route}`);
    expect(REQUESTS.map(([method, route]) => `${method} ${route}`).sort()).toEqual(known.sort());
  });

  it('is in no log and no answer when writing breaks', async () => {
    const me = await as([office]);
    await stopWrites();
    for (const [method, route, body] of REQUESTS.filter(([method]) => method !== 'GET')) {
      const answer = await me(method, address(route), body);
      const said = await answer.text();
      // An import that was never made has nothing to take back.
      if (route !== '/imports/:id')
        expect([route, answer.status, said]).toEqual([route, 500, '{"error":"unexpected"}']);
    }
    expect(written()).toContain('/api/offices/:officeId/communications');
    expect(written()).not.toContain(NOTE);
  });

  it('is in no log and no answer when the tables are gone', async () => {
    const me = await as([office]);
    await loseTables();
    for (const [method, route, body] of REQUESTS) {
      const answer = await me(method, address(route), body);
      // `home` is kept ready, so it is still there for whoever may read it.
      if (!answer.ok) expect(await answer.text(), route).not.toContain(NOTE);
    }
    expect(written()).toContain('no such table');
    expect(written()).not.toContain(NOTE);
  });

  it('is in no log and no answer when the request is wrong', async () => {
    const me = await as([office]);
    for (const [method, route, body] of REQUESTS.filter(([, , body]) => body)) {
      const wrong = Object.fromEntries(Object.keys(body ?? {}).map((key) => [key, { [NOTE]: NOTE }]));
      const answer = await me(method, address(route), wrong);
      expect([route, answer.status]).toEqual([route, 422]);
      expect(await answer.text(), route).not.toContain(NOTE);
    }
    for (const path of [`/partners/${NOTE}`, `/insights?months=${NOTE}`, `/${NOTE}`])
      expect(await (await me('GET', `/offices/${office}${path}`)).text(), path).not.toContain(NOTE);
    expect(written()).not.toContain(NOTE);
  });

  // Cloudflare logs what an object throws, before our own code sees it.
  it('is in nothing the object throws', async () => {
    await stopWrites();
    await inTheObject((object) => {
      const thrown = [
        () => object.log(1, newCommunication.parse({ ...talk, followUp: next })),
        () => object.changeCommunication(1, 1, { notes: NOTE, followUp: next }),
        () => object.updateFollowUp(1, 1, followUpPatch.parse({ what: NOTE })),
        () => object.import(1, [{ ...talk, notes: `${NOTE} twice`, followUps: [] }]),
      ].map((write) => {
        try {
          write();
        } catch (error) {
          return `${(error as Error).stack} ${JSON.stringify(error)} ${(error as Error).cause}`;
        }
        return 'nothing';
      });
      expect(thrown.filter((text) => !text.includes('broken') || text.includes(NOTE))).toEqual([]);
    });
  });
});
