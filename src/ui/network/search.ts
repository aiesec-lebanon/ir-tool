import { z } from 'zod';
import { PROGRAMMES } from '../../shared/domain.ts';
import { listOf } from '../address.ts';
import { isSort, type Sort } from './partners.ts';

/** What a copied link carries. Anything else in the address is left out. */
export const networkSearch = z.object({
  view: z.enum(['map', 'list']).optional().catch(undefined),
  who: z.literal('team').optional().catch(undefined),
  off: listOf(z.enum(PROGRAMMES)),
  sort: z
    .custom<Sort>((value) => typeof value === 'string' && isSort(value))
    .optional()
    .catch(undefined),
});
export type NetworkSearch = z.infer<typeof networkSearch>;
