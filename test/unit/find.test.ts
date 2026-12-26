import { describe, expect, it } from 'vitest';
import { canPartner, canView } from '../../src/shared/access.ts';
import { networkOf } from '../../src/ui/offices.ts';
import { entries, find } from '../../src/ui/search/find.ts';
import { lc, mc, OFFICES } from '../fake-expa/world.ts';

const LEBANON = mc('Lebanon');
const offices = networkOf(
  OFFICES.map((office) => ({
    ...office,
    open: (office.type !== 'mc' && office.type !== 'lc') || [office.id, office.parentId].includes(LEBANON),
  })),
);
const [BEIRUT, EGYPT, ROMANIA] = [lc('Beirut'), mc('Egypt'), mc('Romania')];
const among = entries(offices, offices.all, (id) => canPartner(BEIRUT, id, offices.all), [ROMANIA, lc('Milan')]);
const names = (text: string) => find(among, text).map(({ name }) => name);

describe('finding an office', () => {
  it('ignores accents and capitals', () => {
    expect(names('sao')).toEqual(['São Paulo']);
    expect(names(' BOGOTA')).toEqual(['Bogotá']);
  });
  it('puts partners first, then MCs, then LCs, and the start of a name before its middle', () => {
    expect(names('an').slice(0, 5)).toEqual(['Milan', 'Romania', 'Canada', 'Finland', 'France']);
    expect(names('ro').slice(0, 2)).toEqual(['Romania', 'Cameroon']);
  });
  it('finds an LC by its country too', () => {
    expect(names('egy')).toEqual(['Egypt', 'Alexandria', 'Cairo', 'Mansoura']);
    expect(find(among, 'egy')[0]?.id).toBe(EGYPT);
  });
  it('offers nobody of the same MC, no Region and not AI', () => {
    for (const text of ['Byblos', 'Lebanon', 'Beirut', 'Europe', 'International']) expect(names(text)).toEqual([]);
  });
  it('offers the partners before anything is typed', () => {
    expect(names('')).toEqual(['Milan', 'Romania']);
  });
  it('offers only open offices to someone who chooses', () => {
    const open = entries(offices, offices.open, (id) => canView([1626], id, offices.open));
    expect(open.map(({ name }) => name)).toEqual(['Lebanon', 'Beirut', 'Byblos', 'Saida', 'Tripoli', 'Zahle']);
  });
  it('goes through 1,100 offices without a pause', () => {
    const many = Array.from({ length: 20 }, (_, i) =>
      among.map((entry) => ({ ...entry, id: entry.id * 100 + i })),
    ).flat();
    const start = performance.now();
    for (const text of ['a', 'an', 'ang', 'bangal']) find(many, text);
    expect(many.length).toBeGreaterThan(1100);
    expect(performance.now() - start).toBeLessThan(200);
  });
});
