import { describe, expect, it } from 'vitest';
import { addUp, count, type Months, monthsBack } from '../../src/shared/exchange.ts';

const eps = (applied: number, approved: number, realized: number) => ({ applied, approved, realized });
const cairo: Months = { '2027-01': { gv: eps(5, 2, 1) }, '2026-12': { gv: eps(3, 1, 1), gte: eps(4, 2, 0) } };
const alexandria: Months = { '2026-12': { gv: eps(2, 1, 0) }, '2026-01': { gta: eps(1, 1, 1) } };
const egypt = addUp([cairo, alexandria]);

describe('EPs sent', () => {
  it('knows the months before this one, also across a new year', () => {
    expect(monthsBack(3, new Date('2027-01-31T23:00:00Z'))).toEqual(['2027-01', '2026-12', '2026-11']);
  });
  it('adds up the LCs of a partner MC', () => {
    expect(egypt).toEqual({
      '2027-01': { gv: eps(5, 2, 1) },
      '2026-12': { gv: eps(5, 2, 1), gte: eps(4, 2, 0) },
      '2026-01': { gta: eps(1, 1, 1) },
    });
  });
  it('leaves what it adds up as it was', () => expect(cairo['2026-12']?.gv).toEqual(eps(3, 1, 1)));
  it('counts one stage, within the months asked for, in one programme or all', () => {
    const year = monthsBack(12, new Date('2027-01-11'));
    expect(count(egypt, 'applied', year)).toBe(14);
    expect(count(egypt, 'approved', year)).toBe(6);
    expect(count(egypt, 'approved', year, ['gv'])).toBe(4);
    expect(count(egypt, 'approved', year, ['gta'])).toBe(0);
    expect(count({}, 'approved', year)).toBe(0);
  });
});
