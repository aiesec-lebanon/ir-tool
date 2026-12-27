import { describe, expect, it } from 'vitest';
import type { FollowUp, Home, Partner } from '../../src/ui/api.ts';
import { headline } from '../../src/ui/network/headline.ts';

const TODAY = '2027-01-11';
const partner = (id: number, change: Partial<Partner> = {}): Partner => ({
  id,
  gv: 'active',
  gta: null,
  gte: null,
  lastOn: '2027-01-01',
  approved: 0,
  ...change,
});
const due = (dueOn: string): FollowUp => ({
  id: 1,
  what: 'Call',
  dueOn,
  assigneeId: 1,
  partnerId: 103,
  communicationId: 1,
  programme: null,
});
const office = (change: Partial<Home> = {}): Home => ({
  members: [{ id: 1, name: 'Lina', here: true }],
  partners: [partner(103)],
  openFollowUps: [],
  sync: { lastOkAt: 1, left: 0, failed: false },
  ...change,
});
const says = (home: Home, ...days: string[]) => headline(home, days.map(due), TODAY);

describe('the headline', () => {
  it('says the first thing that is true', () => {
    const late = '2027-01-10';
    const drawing = office({ sync: { lastOkAt: null, left: 48, failed: false } });
    const silent = office({ partners: [partner(103, { lastOn: null })] });
    expect(says(office({ members: [] }), late)).toEqual({ kind: 'unused' });
    expect(says(drawing, late)).toEqual({ kind: 'drawing' });
    expect(says(silent)).toEqual({ kind: 'ready' });
    expect(says(office({ partners: [] }))).toEqual({ kind: 'empty' });
    expect(says(office(), late, late, TODAY)).toEqual({ kind: 'late', count: 2 });
    expect(says(office(), TODAY, '2027-01-12')).toEqual({ kind: 'today', count: 1 });
    expect(says(office(), '2027-01-12')).toEqual({ kind: 'later' });
    expect(says(office())).toMatchObject({ kind: 'none', quietest: { id: 103 } });
  });

  it('names the quietest partner that is active or a prospect and has talked before', () => {
    const partners = [
      partner(1, { lastOn: '2026-01-01', gv: 'paused' }),
      partner(2, { lastOn: '2026-05-01', gv: 'inactive', gte: 'prospect' }),
      partner(3, { lastOn: '2026-10-01' }),
      partner(4, { lastOn: null }),
    ];
    expect(says(office({ partners }))).toMatchObject({ quietest: { id: 2 } });
    expect(says(office({ partners: [partner(1, { gv: null })] }))).toEqual({ kind: 'none', quietest: null });
  });
});
