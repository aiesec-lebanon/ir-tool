import { describe, expect, it } from 'vitest';
import {
  canEdit,
  canPartner,
  canView,
  isAdmin,
  LC_ROLES,
  type Office,
  type Offices,
  officesHeld,
} from '../../src/shared/access.ts';

const list: Office[] = [
  { id: 1626, name: 'AIESEC International', type: 'ai', parentId: null },
  { id: 1629, name: 'Europe', type: 'region', parentId: 1626 },
  { id: 1632, name: 'Middle East and Africa', type: 'region', parentId: 1626 },
  { id: 10, name: 'Lebanon', type: 'mc', parentId: 1632 },
  { id: 101, name: 'Beirut', type: 'lc', parentId: 10 },
  { id: 102, name: 'Byblos', type: 'lc', parentId: 10 },
  { id: 11, name: 'Egypt', type: 'mc', parentId: 1632 },
  { id: 111, name: 'Cairo', type: 'lc', parentId: 11 },
  { id: 20, name: 'Germany', type: 'mc', parentId: 1629 },
  { id: 201, name: 'Berlin', type: 'lc', parentId: 20 },
];
const offices: Offices = new Map(list.map((office) => [office.id, office]));
const networks = list.filter((o) => o.type === 'mc' || o.type === 'lc');
const where = (allowed: typeof canView, held: number[]) =>
  networks.filter((o) => allowed(held, o.id, offices)).map((o) => o.name);

const everyone = networks.map((o) => o.name);
const table = [
  { who: 'an LC', held: [101], edits: ['Beirut'], reads: ['Beirut'] },
  { who: 'an MC', held: [10], edits: ['Lebanon'], reads: ['Lebanon', 'Beirut', 'Byblos'] },
  { who: 'a Region', held: [1632], edits: [], reads: ['Lebanon', 'Beirut', 'Byblos', 'Egypt', 'Cairo'] },
  { who: 'AI', held: [1626], edits: [], reads: everyone },
  {
    who: 'an MC and another Region',
    held: [10, 1629],
    edits: ['Lebanon'],
    reads: ['Lebanon', 'Beirut', 'Byblos', 'Germany', 'Berlin'],
  },
  { who: 'nobody', held: [], edits: [], reads: [] },
];

describe('you change your own office and read everything below it', () => {
  it.each(table)('$who', ({ held, edits, reads }) => {
    expect(where(canEdit, held)).toEqual(edits);
    expect(where(canView, held)).toEqual(reads);
  });
  it('refuses an office that does not exist, even to AI', () => {
    expect(canView([1626], 999, offices)).toBe(false);
    expect(canEdit([999], 999, offices)).toBe(false);
  });
  it('gives a Region or AI no network of its own', () => {
    expect(canView([1626], 1626, offices)).toBe(false);
    expect(canEdit([1632], 1632, offices)).toBe(false);
  });
  it('survives a list in which two offices are each above the other', () => {
    const loop: Offices = new Map([
      [1, { id: 1, name: 'A', type: 'mc', parentId: 2 }],
      [2, { id: 2, name: 'B', type: 'region', parentId: 1 }],
    ]);
    expect(canView([1626], 1, loop)).toBe(false);
  });
});

describe('which positions count', () => {
  const held = (officeId: number, role: string) => officesHeld([{ officeId, role }], offices);

  it.each(LC_ROLES)('in an LC: %s', (role) => expect(held(101, role)).toEqual([101]));
  it.each(['Team Leader', 'Member', 'LCVP Elect', 'lcp', ''])('not in an LC: "%s"', (role) =>
    expect(held(101, role)).toEqual([]),
  );
  it.each([10, 1632, 1626])('every position above an LC, such as at %i', (id) =>
    expect(held(id, 'Anything')).toEqual([id]),
  );
  it('nothing at an office EXPA does not list', () => expect(held(555, 'LCP')).toEqual([]));
  it('each office once', () => {
    const twice = [
      { officeId: 10, role: 'MCP' },
      { officeId: 10, role: 'MCVP' },
    ];
    expect(officesHeld(twice, offices)).toEqual([10]);
  });
});

describe('who can be a partner', () => {
  it.each([
    ['LC to LC', 101, 111, true],
    ['LC to MC', 101, 11, true],
    ['MC to LC', 10, 111, true],
    ['MC to MC', 10, 11, true],
    ['itself', 101, 101, false],
    ['an LC in the same MC', 101, 102, false],
    ['its own MC', 101, 10, false],
    ['its own LC', 10, 101, false],
    ['a Region', 101, 1629, false],
    ['nobody we know', 101, 999, false],
  ])('%s', (_, from, to, allowed) => expect(canPartner(from, to, offices)).toBe(allowed));
});

describe('the bug reports go to', () => {
  it.each([
    ['MCP', 'MCP', 'Presidency', true],
    ['MCVP', 'MCVP IM', '', true],
    ['MCVP', 'MCVP', 'IM - Information Management', true],
    ['MCVP', 'MCVP oGX', 'oGX - Outgoing Exchange', true],
    ['MCVP', 'MCVP oGX & BD', '', true],
    ['MCVP', 'MCVP iGV', 'Incoming Global Volunteer', false],
    ['MCVP', 'MCVP TIM', 'Talent and Impact', false],
    ['Manager', 'MCM IM', '', true],
    ['Manager', 'MCM oGX', 'Outgoing Exchange', false],
    ['Manager', 'Manager', 'Information Management', false],
    ['Manager', 'Assistant to the MCP', '', false],
  ])('%s, %s, %s: %s', (role, title, team, gets) => {
    expect(isAdmin({ officeId: 10, role, title, team })).toBe(gets);
  });
});
