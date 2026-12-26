import { describe, expect, it } from 'vitest';
import { readAddress, writeAddress } from '../../src/ui/address.ts';
import { networkSearch } from '../../src/ui/network/search.ts';

describe('the address of a network', () => {
  const read = (text: string) => networkSearch.parse(readAddress(text));
  it('is short, and opens the same view again', () => {
    const search = { who: 'team', off: ['gta', 'gte'], sort: '-approved' } as const;
    const text = writeAddress(search);
    expect(text).toBe('?who=team&off=gta,gte&sort=-approved');
    expect(read(text)).toEqual(search);
  });
  it('is empty for the usual view, and leaves out what it does not know', () => {
    expect(writeAddress({ who: undefined })).toBe('');
    expect(read('')).toEqual({});
    expect(read('?who=me&off=igv&sort=toString&x=1')).toEqual({});
  });
});
