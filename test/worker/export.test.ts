import { describe, expect, it, vi } from 'vitest';
import { canPartner } from '../../src/shared/access.ts';
import { columnsOf, parse, rowsOf, toImport } from '../../src/ui/import/read-sheet.ts';
import { networkOf } from '../../src/ui/offices.ts';
import { entries } from '../../src/ui/search/find.ts';
import { lc, mc, OFFICES } from '../fake-expa/world.ts';
import { as, enter, store } from './people.ts';

// The reader shares a file with a hook, and this runtime cannot load React.
vi.mock('react', () => ({ useSyncExternalStore: null }));

const [BEIRUT, BYBLOS] = [lc('Beirut'), lc('Byblos')];
const TODAY = '2026-12-27';
const NASTY = '=1+1\n"quoted", with; tabs\tand, commas;=3+3\n-one; ＝4';

const talk = { type: 'call', topic: 'relationship', programme: null, followUp: null };
const TALKS = [
  { ...talk, partnerId: lc('Cairo'), occurredOn: '2026-12-20', notes: NASTY, topic: 'ep_case', programme: 'gte' },
  { ...talk, partnerId: mc('Egypt'), occurredOn: '2026-12-20', notes: "'=2+2 stays as it is", type: 'meeting' },
  { ...talk, partnerId: lc('Hanoi'), occurredOn: '2026-12-21', notes: '', type: 'message', topic: 'partnership_deal' },
  {
    ...{ ...talk, partnerId: lc('Hanoi'), occurredOn: '2026-01-05', notes: '＝10 places', programme: 'gv' },
    followUp: { what: '@Omar: ask again', dueOn: '2026-01-10', assigneeId: 1 },
  },
];

const said = async (officeId: number) => {
  const partners = await Promise.all(
    [lc('Cairo'), mc('Egypt'), lc('Hanoi')].map(async (id) => (await store(officeId)).partner(id)),
  );
  return partners
    .flatMap(({ communications }) => communications)
    .map(({ id, importId, createdAt, followUps, ...rest }) => ({
      ...rest,
      followUps: followUps.map(({ what, dueOn, assigneeId, completedAt }) => ({
        ...{ what, dueOn, assigneeId, doneOn: completedAt?.toISOString().slice(0, 10) },
      })),
    }));
};

describe('a download', () => {
  it('can be imported into an empty office, and gives the same conversations', async () => {
    await enter(BEIRUT, 1);
    await enter(BYBLOS, 1);
    const [yara, byblos] = [await as([BEIRUT]), await as([BYBLOS])];
    for (const each of TALKS) expect((await yara('POST', `/offices/${BEIRUT}/communications`, each)).status).toBe(201);
    const [last] = (await (await store(BEIRUT)).partner(lc('Hanoi'))).communications.slice(-1);
    await yara('PATCH', `/offices/${BEIRUT}/follow-ups/${last?.followUps[0]?.id}`, { done: true });
    const followUp = { what: 'Send draft', dueOn: '2026-02-01', assigneeId: 1 };
    await yara('PATCH', `/offices/${BEIRUT}/communications/${last?.id}`, { followUp });

    const response = await yara('GET', `/offices/${BEIRUT}/export`);
    expect(response.headers.get('content-type')).toBe('text/csv; charset=utf-8');
    const csv = await response.text();
    expect(csv).toContain('"Cairo, Egypt"');
    expect(csv).toContain(`"'=1+1\n""quoted""`);
    expect(csv).toContain("commas;'=3+3\n'-one");
    expect(csv).toContain(`"''=2+2`);
    expect(csv).toContain(`"'@Omar`);
    expect(csv).toContain(`"'＝10 places`);

    const sheet = parse(csv);
    const columns = columnsOf(sheet.headers);
    const { all, open } = networkOf(OFFICES.map((office) => ({ ...office, open: true })));
    const offices = entries({ all, open }, all, (id) => canPartner(BYBLOS, id, all), []);
    const known = { offices, members: [{ id: 1, name: 'P1' }], me: 1, today: TODAY };
    const rows = rowsOf(sheet, { columns, order: 'day', names: {}, days: {}, out: [] }, known);
    expect(rows.map(({ looks }) => looks)).toEqual(Array(5).fill({}));
    const talks = toImport(rows, TODAY, columns.includes('done'));
    expect((await byblos('POST', `/offices/${BYBLOS}/imports`, { talks })).status).toBe(201);
    expect(await said(BYBLOS)).toEqual(await said(BEIRUT));
    expect(await said(BYBLOS)).toHaveLength(4);
  });

  it('is only for the office itself, and leaves a line in the log that says nothing of it', async () => {
    const written = vi.spyOn(console, 'log').mockImplementation(() => {});
    await enter(BEIRUT, 1);
    const [lina, yara] = [await as([mc('Lebanon')], 5), await as([BEIRUT], 7)];
    expect((await lina('GET', `/offices/${BEIRUT}/home`)).status).toBe(200);
    expect((await lina('GET', `/offices/${BEIRUT}/export`)).status).toBe(403);
    expect(written).not.toHaveBeenCalled();
    expect((await yara('GET', `/offices/${BEIRUT}/export`)).status).toBe(200);
    expect(written.mock.calls).toEqual([[{ event: 'export', officeId: BEIRUT, personId: 7 }]]);
    written.mockRestore();
  });
});
