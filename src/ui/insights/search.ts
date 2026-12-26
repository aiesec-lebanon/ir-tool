import { z } from 'zod';
import { PERIODS } from '../../shared/exchange.ts';
import { networkSearch } from '../network/search.ts';

export const insightsSearch = networkSearch
  .pick({ off: true })
  .extend({ months: z.coerce.number().pipe(z.literal(PERIODS)).optional().catch(undefined) });
