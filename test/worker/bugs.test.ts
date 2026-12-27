import { runInDurableObject } from 'cloudflare:test';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OfficeStore } from '../../src/worker/office-store.ts';
import { lc, mc } from '../fake-expa/world.ts';
import { as, enter, store } from './people.ts';

const [LEBANON, EGYPT, BEIRUT] = [mc('Lebanon'), mc('Egypt'), lc('Beirut')];
const SOON = Date.now() + 60_000;
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const WHAT = 'The map of Rana stays white';

const report = (what: string, picture?: Uint8Array<ArrayBuffer>, page = `/o/${BEIRUT}`) => {
  const form = new FormData();
  form.set('what', what);
  form.set('page', page);
  if (picture) form.set('picture', new File([picture], 'picture.jpg', { type: 'image/jpeg' }));
  return form;
};
const admin = () => as([LEBANON], 2, SOON, [LEBANON]);
type Bug = { id: number; what: string; status: string; reporterName: string; hasPicture: boolean };
const read = async (person: Awaited<ReturnType<typeof as>>) => (await (await person('GET', '/bugs')).json()) as Bug[];

afterEach(async () => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  await inTheObject((_, sql) => sql.exec('delete from bugs'));
});
const inTheObject = async (work: (object: OfficeStore, sql: SqlStorage) => void) =>
  runInDurableObject(await store(LEBANON), (object: OfficeStore, { storage }) => work(object, storage.sql));

describe('a bug report', () => {
  it('reaches the admins, and otherwise only who sent it', async () => {
    const yara = await as([BEIRUT], 10);
    expect((await yara('POST', '/bugs', report(WHAT, JPEG))).status).toBe(201);
    const sent = { what: WHAT, page: `/o/${BEIRUT}`, status: 'new', reporterName: 'Test', hasPicture: true };
    expect(await read(yara)).toMatchObject([sent]);
    expect(await read(await admin())).toMatchObject([sent]);
    expect(await read(await as([LEBANON], 1))).toEqual([]);
    expect(await read(await as([EGYPT], 4, SOON, [EGYPT]))).toEqual([]);
  });

  it('is changed and looked into only by the admins', async () => {
    const yara = await as([BEIRUT], 10);
    await yara('POST', '/bugs', report(WHAT, JPEG));
    const omar = await admin();
    const [{ id } = { id: 0 }] = await read(omar);
    for (const other of [yara, await as([LEBANON], 1), await as([EGYPT], 4, SOON, [EGYPT])]) {
      expect((await other('PUT', `/bugs/${id}/status`, { status: 'fixed' })).status).toBe(403);
      expect((await other('GET', `/bugs/${id}/picture`)).status).toBe(403);
    }
    const picture = await omar('GET', `/bugs/${id}/picture`);
    expect(picture.headers.get('content-type')).toBe('image/jpeg');
    expect(picture.headers.get('x-content-type-options')).toBe('nosniff');
    expect(new Uint8Array(await picture.arrayBuffer())).toEqual(JPEG);
    expect((await omar('PUT', `/bugs/${id}/status`, { status: 'gone' })).status).toBe(422);
    expect(await (await omar('PUT', `/bugs/${id}/status`, { status: 'fixed' })).json()).toMatchObject([
      { id, status: 'fixed' },
    ]);
    expect(await read(yara)).toMatchObject([{ id, status: 'fixed' }]);
  });

  it('needs words, and takes only a JPEG as a picture', async () => {
    const yara = await as([BEIRUT], 10);
    const svg = new TextEncoder().encode('<svg onload=alert(1)>');
    for (const wrong of [
      report('  '),
      report('x'.repeat(3001)),
      report(WHAT, svg),
      report(WHAT, new Uint8Array(900_001)),
    ])
      expect((await yara('POST', '/bugs', wrong)).status).toBe(422);
    expect(await read(yara)).toEqual([]);
  });

  it('leads an admin only to a page of this tool', async () => {
    const yara = await as([BEIRUT], 10);
    for (const page of ['//evil.test', 'https://evil.test', '/api/auth/logout', '/o/1/../../evil'])
      expect([page, (await yara('POST', '/bugs', report(WHAT, undefined, page))).status]).toEqual([page, 422]);
  });

  it('is not for someone who holds no office', async () => {
    const karim = await as([], 8);
    expect((await karim('POST', '/bugs', report(WHAT))).status).toBe(403);
    expect((await karim('GET', '/bugs')).status).toBe(403);
  });

  it('can be sent five times a day', async () => {
    const yara = await as([BEIRUT], 10);
    for (let i = 0; i < 5; i++) expect((await yara('POST', '/bugs', report(WHAT))).status).toBe(201);
    const sixth = await yara('POST', '/bugs', report(WHAT));
    expect([sixth.status, await sixth.json()]).toEqual([422, { error: 'enough_today' }]);
    expect((await (await as([BEIRUT], 9))('POST', '/bugs', report(WHAT))).status).toBe(201);
  });

  it('stands under the open ones when it is closed, and goes after a year', async () => {
    const omar = await admin();
    for (const what of ['first', 'second', 'third']) await omar('POST', '/bugs', report(what));
    const [third] = await read(omar);
    await omar('PUT', `/bugs/${third?.id}/status`, { status: 'wont_fix' });
    expect((await read(omar)).map(({ what }) => what)).toEqual(['second', 'first', 'third']);
    await enter(LEBANON, 2);
    await inTheObject(async (object, sql) => {
      sql.exec("update bugs set created_at = ? where what = 'first'", Date.now() - 366 * 24 * 3_600_000);
      await object.alarm();
    });
    expect((await read(omar)).map(({ what }) => what)).toEqual(['second', 'third']);
  });

  it('is in no log and no answer when writing breaks', async () => {
    const logged: unknown[] = [];
    for (const level of ['log', 'warn', 'error'] as const)
      vi.spyOn(console, level).mockImplementation((...said) => void logged.push(...said));
    await inTheObject((_, sql) =>
      sql.exec("create trigger stop before insert on bugs begin select raise(abort, 'broken'); end"),
    );
    const answer = await (await as([BEIRUT], 10))('POST', '/bugs', report(WHAT));
    expect([answer.status, await answer.text()]).toEqual([500, '{"error":"unexpected"}']);
    expect(JSON.stringify(logged)).toContain('/api/bugs');
    expect(JSON.stringify(logged)).not.toContain('Rana');
    await inTheObject((_, sql) => sql.exec('drop trigger stop'));
  });
});
