import { expect, it } from 'vitest';
import { monthNow, staleSince } from '../../src/ui/sync.ts';

it('counts the months of the first sync, three questions each', () => {
  expect([0, 72, 71, 70, 69, 48, 3, 1].map(monthNow)).toEqual([1, 1, 1, 1, 2, 9, 24, 24]);
});

it('says how old the numbers are only after a night was missed', () => {
  const at = Date.parse('2027-01-09T12:00:00');
  const hours = (n: number) => staleSince({ lastOkAt: at, left: 0, failed: true }, at + n * 3_600_000);
  expect([hours(1), hours(25), hours(27), hours(80)]).toEqual([null, null, '9 January', '9 January']);
  expect(staleSince({ lastOkAt: null, left: 40, failed: true }, at)).toBeNull();
});
