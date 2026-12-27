import { PERIODS } from '../../shared/exchange.ts';
import { oneOf } from '../address.ts';
import { type Off, offSearch } from '../network/search.ts';
import type { Months } from './Period.tsx';

export const insightsSearch = (raw: Record<string, unknown>): Off & { months?: Months | undefined } => ({
  ...offSearch(raw),
  months: oneOf(PERIODS, raw.months),
});
