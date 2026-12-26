import { env, exports } from 'cloudflare:workers';
import { type Offices, regionOf } from '../shared/access.ts';

const PLACES: Record<number, 'eu' | DurableObjectLocationHint> = { 1629: 'eu', 1630: 'apac', 1632: 'me', 1627: 'sam' };
export const placeOf = (officeId: number, offices: Offices) => PLACES[regionOf(officeId, offices)?.id ?? 0];

// The first call fixes where a database lives, for good.
export function storeFor(officeId: number, offices: Offices) {
  const place = placeOf(officeId, offices);
  const name = String(officeId);
  if (place !== 'eu') return exports.OfficeStore.getByName(name, place ? { locationHint: place } : {});
  // The local runtime knows no EU.
  const stores = env.EU_STORAGE === 'on' ? exports.OfficeStore.jurisdiction('eu') : exports.OfficeStore;
  return stores.getByName(name);
}
