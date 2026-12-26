import { canView, mcOf, type Office, type Offices, regionOf } from '../shared/access.ts';
import { formerMember, nav } from './copy.ts';

export type Network = { all: Offices; open: Offices };

export const networkOf = (list: (Office & { open: boolean })[]): Network => ({
  all: new Map(list.map(({ open: _, ...office }) => [office.id, office])),
  open: new Map(list.filter((office) => office.open).map(({ open: _, ...office }) => [office.id, office])),
});

export type Place = { id: number; name: string; country: string | null; regionId: number };

/** An MC is its country. An LC says where it is. */
export function placeOf(id: number, { all }: Network): Place {
  const office = all.get(id);
  return {
    id,
    name: office?.name ?? `${id}`,
    country: office?.type === 'lc' ? (mcOf(id, all)?.name ?? null) : null,
    regionId: regionOf(id, all)?.id ?? 0,
  };
}

export const fullName = ({ name, country }: Pick<Place, 'name' | 'country'>) =>
  country ? `${name}, ${country}` : name;

export const firstName = (name: string) => (name === formerMember ? name : (name.split(' ')[0] ?? name));

export function officeName(id: number, { all }: Network) {
  const office = all.get(id);
  return office?.type === 'ai' ? office.name : nav.office(office?.name ?? `${id}`);
}

export const mayOpenAny = (held: number[], { open }: Network) => [...open.keys()].some((id) => canView(held, id, open));

const LAST = 'last-office';
export const rememberOffice = (id: number) => localStorage.setItem(LAST, String(id));

export function startAt(held: number[], { open }: Network): number | null {
  const [only] = held;
  if (held.length === 1 && only && canView(held, only, open)) return only;
  const last = Number(localStorage.getItem(LAST));
  return canView(held, last, open) ? last : null;
}
