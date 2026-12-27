import type { Offices } from '../../shared/access.ts';
import { type Network, type Place, placeOf } from '../offices.ts';

export type Entry = Place & { group: number; key: string; countryKey: string };

const AT_MOST = 50;

/** "sao" finds São Paulo. */
export const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** Partners first, then MCs, then LCs. */
export function entries(offices: Network, among: Offices, allowed: (id: number) => boolean, partners: number[] = []) {
  const known = new Set(partners);
  return [...among.values()]
    .filter(({ id, type }) => (type === 'mc' || type === 'lc') && allowed(id))
    .map(({ id, type }): Entry => {
      const place = placeOf(id, offices);
      const group = known.has(id) ? 0 : type === 'mc' ? 1 : 2;
      return { ...place, group, key: plain(place.name), countryKey: plain(place.country ?? '') };
    })
    .sort((a, b) => a.group - b.group || a.key.localeCompare(b.key) || a.countryKey.localeCompare(b.countryKey));
}

/** Without a text: the partners. */
export function find(among: Entry[], text: string): Entry[] {
  const wanted = plain(text);
  if (!wanted) return among.filter(({ group }) => group === 0).slice(0, AT_MOST);
  const rank = ({ group, key, countryKey }: Entry) => {
    const how = key.startsWith(wanted)
      ? 0
      : key.includes(` ${wanted}`)
        ? 1
        : key.includes(wanted)
          ? 2
          : countryKey.includes(wanted)
            ? 3
            : null;
    return how === null ? null : group * 10 + how;
  };
  return among
    .flatMap((entry) => {
      const place = rank(entry);
      return place === null ? [] : [{ entry, place }];
    })
    .sort((a, b) => a.place - b.place)
    .slice(0, AT_MOST)
    .map(({ entry }) => entry);
}
