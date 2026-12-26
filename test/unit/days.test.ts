import { afterEach, describe, expect, it } from 'vitest';
import { addDays, ago, daysBetween, dueName, monthName, monthShort, since, today } from '../../src/ui/days.ts';

const zone = process.env.TZ;
afterEach(() => {
  if (zone === undefined) delete process.env.TZ;
  else process.env.TZ = zone;
});

describe('today', () => {
  it.each([
    ['Pacific/Fiji', '2027-01-12'],
    ['Asia/Beirut', '2027-01-11'],
    ['UTC', '2027-01-11'],
    ['America/Lima', '2027-01-11'],
    ['Pacific/Kiritimati', '2027-01-12'],
  ])('is the one in %s', (tz, day) => {
    process.env.TZ = tz;
    expect(today(new Date('2027-01-11T13:00:00Z'))).toBe(day);
  });
  it.each([
    ['2027-03-27T21:59:00Z', '2027-03-27'],
    ['2027-03-27T22:00:00Z', '2027-03-28'],
    ['2027-03-28T21:00:00Z', '2027-03-29'],
  ])('is right around the night the clock changes in Beirut, at %s', (moment, day) => {
    process.env.TZ = 'Asia/Beirut';
    expect(today(new Date(moment))).toBe(day);
  });
});

describe('days', () => {
  it('are whole over a clock change, a month and a leap day', () => {
    process.env.TZ = 'Asia/Beirut';
    expect(daysBetween('2027-03-27', '2027-03-29')).toBe(2);
    expect(addDays('2028-02-28', 2)).toBe('2028-03-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
  });
  it.each([
    ['2027-01-07', '4 days late'],
    ['2027-01-10', '1 day late'],
    ['2027-01-11', 'today'],
    ['2027-01-12', 'tomorrow'],
    ['2027-01-14', 'Thursday'],
    ['2027-01-17', 'Sunday'],
    ['2027-01-18', '18 Jan'],
    ['2028-01-18', '18 Jan 2028'],
  ])('due on %s is "%s"', (day, words) => expect(dueName(day, '2027-01-11')).toBe(words));
  it.each([
    ['2027-01-12', 'today', 'today'],
    ['2027-01-11', 'today', 'today'],
    ['2027-01-10', 'yesterday', '1 day'],
    ['2026-12-01', '41 days ago', '41 days'],
    ['2026-11-20', '2 months ago', '2 months'],
    ['2026-10-28', '3 months ago', '3 months'],
  ])('%s was "%s"', (day, words, span) => {
    expect(ago(day, '2027-01-11')).toBe(words);
    expect(since(day, '2027-01-11')).toBe(span);
  });
});

it('names months in three letters, also September', () => {
  expect([monthShort('2026-09'), monthShort('2027-01'), monthName('2027-01')]).toEqual(['Sep', 'Jan', 'January 2027']);
});
