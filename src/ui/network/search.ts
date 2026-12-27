import { PROGRAMMES, type Programme } from '../../shared/domain.ts';
import { oneOf, someOf } from '../address.ts';
import { isSort, type Sort } from './partners.ts';

type Raw = Record<string, unknown>;
export type Off = { off?: Programme[] | undefined };
export type NetworkSearch = Off & {
  view?: 'map' | 'list' | undefined;
  who?: 'team' | undefined;
  sort?: Sort | undefined;
};

export const offSearch = ({ off }: Raw): Off => ({ off: someOf(PROGRAMMES, off) });

/** What a copied link carries. Anything else in the address is left out. */
export const networkSearch = ({ view, who, sort, ...raw }: Raw): NetworkSearch => ({
  ...offSearch(raw),
  view: oneOf(['map', 'list'], view),
  who: oneOf(['team'], who),
  sort: typeof sort === 'string' && isSort(sort) ? sort : undefined,
});
