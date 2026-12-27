import { mcOf, type Office, type Offices } from '../shared/access.ts';
import { fetchOffices } from './expa.ts';
import { placeOf } from './stores.ts';

/** `runBy`: the MC that runs the tool, and gets the bug reports. */
export type Directory = { all: Offices; open: Offices; runBy: number | undefined };

const KEY = 'offices';
const FRESH_FOR = 5 * 60_000;
const byId = (offices: Office[]): Offices => new Map(offices.map((office) => [office.id, office]));

let memory: { until: number; directory: Directory } | null = null;

// Throws when memory, KV and EXPA all fail, so nobody gets in by accident.
export async function loadDirectory(env: Env): Promise<Directory> {
  if (memory && memory.until > Date.now()) return memory.directory;
  const offices = (await env.DIRECTORY.get<Office[]>(KEY, 'json')) ?? (await refreshDirectory(env));
  const all = byId(offices);
  const runBy = offices.find(({ type, name }) => type === 'mc' && name === env.RUN_BY)?.id;
  memory = { until: Date.now() + FRESH_FOR, directory: { all, open: openTo(env.OPEN_TO, all), runBy } };
  return memory.directory;
}

export async function refreshDirectory(env: Env): Promise<Office[]> {
  const offices = await fetchOffices(env);
  for (const type of ['ai', 'region', 'mc', 'lc'] as const) {
    if (!offices.some((office) => office.type === type)) throw new Error(`EXPA lists no office of type ${type}`);
  }
  const before = await env.DIRECTORY.get<Office[]>(KEY, 'json');
  if (before) refuseOddChange(byId(before), byId(offices));
  await env.DIRECTORY.put(KEY, JSON.stringify(offices));
  return offices;
}

function refuseOddChange(before: Offices, now: Offices) {
  if (now.size < before.size * 0.9) throw new Error(`EXPA lists ${now.size} offices, last time ${before.size}`);
  const inEurope = (id: number, offices: Offices) => placeOf(id, offices) === 'eu';
  // Its database stands on one side for good, so it would open an empty one on the other.
  const moved = [...now.keys()].find((id) => before.has(id) && inEurope(id, before) !== inEurope(id, now));
  if (moved) throw new Error(`EXPA moved office ${moved} into or out of Europe`);
}

export function openTo(names: string, all: Offices): Offices {
  const list = names
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
  if (list.length === 0) return all;
  return new Map(
    [...all].filter(([id, { type }]) => {
      const mc = mcOf(id, all);
      return mc ? list.includes(mc.name) : type !== 'lc';
    }),
  );
}
