import { describe, expect, it } from 'vitest';
import type { FollowUp, Partner } from '../../src/ui/api.ts';
import { isSort, lateFirst, sorted, viewsOf } from '../../src/ui/network/partners.ts';
import { networkOf } from '../../src/ui/offices.ts';
import { lc, mc, OFFICES } from '../fake-expa/world.ts';

const TODAY = '2027-01-11';
const offices = networkOf(OFFICES.map((office) => ({ ...office, open: true })));
const partner = (id: number, change: Partial<Partner> = {}): Partner => ({
  id,
  gv: null,
  gta: null,
  gte: null,
  lastOn: null,
  approved: 0,
  ...change,
});
const due = (partnerId: number, dueOn: string): FollowUp => ({
  id: 1,
  what: 'Call',
  dueOn,
  assigneeId: 1,
  partnerId,
  communicationId: 1,
  programme: null,
});
const [EGYPT, BRAZIL, CAIRO, POLAND] = [mc('Egypt'), mc('Brazil'), lc('Cairo'), mc('Poland')];
const partners = [
  partner(EGYPT, { gv: 'active', gta: 'paused', lastOn: '2027-01-08', approved: 28 }),
  partner(CAIRO, { gv: 'prospect', lastOn: '2026-11-02' }),
  partner(BRAZIL, { gta: 'prospect', lastOn: '2026-12-23', approved: 35 }),
  partner(POLAND),
];
const ids = (list: { id: number }[]) => list.map(({ id }) => id);

describe('partners', () => {
  it('say where they are and how late the oldest open follow-up is', () => {
    const followUps = [due(EGYPT, '2027-01-12'), due(EGYPT, '2027-01-09'), due(CAIRO, '2027-01-14')];
    const views = viewsOf(partners, followUps, offices, TODAY);
    expect(views.map(({ name, country, late }) => [name, country, late])).toEqual([
      ['Egypt', null, 2],
      ['Cairo', 'Egypt', -3],
      ['Brazil', null, null],
      ['Poland', null, null],
    ]);
  });

  it('lose the arcs of a programme that is off, and go when nothing is left', () => {
    const views = viewsOf(partners, [], offices, TODAY, ['gta']);
    expect(ids(views)).toEqual([EGYPT, CAIRO]);
    expect(views[0]?.statuses).toEqual({ gv: 'active' });
  });

  it('are sorted by any column, both ways, with names as the last word', () => {
    const by = (sort: Parameters<typeof sorted>[1]) => ids(sorted(viewsOf(partners, [], offices, TODAY), sort));
    expect(by('lastTalked')).toEqual([POLAND, CAIRO, BRAZIL, EGYPT]);
    expect(by('-lastTalked')).toEqual([EGYPT, BRAZIL, CAIRO, POLAND]);
    expect(by('partner')).toEqual([BRAZIL, CAIRO, EGYPT, POLAND]);
    expect(by('-partner')).toEqual([POLAND, EGYPT, CAIRO, BRAZIL]);
    expect(by('gv')).toEqual([EGYPT, CAIRO, BRAZIL, POLAND]);
    expect(by('approved')).toEqual([BRAZIL, EGYPT, CAIRO, POLAND]);
    expect(by('-approved')).toEqual([CAIRO, POLAND, EGYPT, BRAZIL]);
  });

  it('put the latest follow-up first on a phone, then what comes up next, then the longest silence', () => {
    const open = [due(CAIRO, '2027-01-14'), due(EGYPT, '2027-01-09'), due(EGYPT, '2027-01-12')];
    expect(ids(lateFirst(viewsOf(partners, open, offices, TODAY)))).toEqual([EGYPT, CAIRO, POLAND, BRAZIL]);
  });

  it('take a sort from the address only if it exists', () => {
    expect(['gv', '-partner', 'name', '--gv', ''].map(isSort)).toEqual([true, true, false, false, false]);
  });
});
