import { describe, expect, it } from 'vitest';
import { idOf, readAddress, writeAddress } from '../../src/ui/address.ts';
import { networkSearch } from '../../src/ui/network/search.ts';

describe('the address of a network', () => {
  const read = (text: string) => networkSearch(readAddress(text));
  it('is short, and opens the same view again', () => {
    const search = { who: 'team', off: ['gta', 'gte'], sort: '-approved' } as const;
    const text = writeAddress(search);
    expect(text).toBe('?who=team&off=gta,gte&sort=-approved');
    expect(read(text)).toEqual(search);
    expect(networkSearch(search)).toEqual(search);
  });
  it('is empty for the usual view, and leaves out what it does not know', () => {
    expect(writeAddress({ who: undefined })).toBe('');
    expect(read('')).toEqual({});
    expect(read('?who=me&off=igv&sort=toString&x=1')).toEqual({});
  });
  it('takes only whole numbers for an office or a partner', () => {
    expect(['148', 148].map(idOf)).toEqual([148, 148]);
    expect(['', '0', '-1', '1.5', 'x', undefined, null].map(idOf)).toEqual(Array(7).fill(undefined));
  });
});
