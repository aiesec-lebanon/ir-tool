import { mcOf, type Office, type Offices } from '../shared/access.ts';
import { fetchOffices } from './expa.ts';

export type Directory = { all: Offices; open: Offices };

const KEY = 'offices';
const FRESH_FOR = 5 * 60_000;
let memory: { until: number; directory: Directory } | null = null;

// Throws when memory, KV and EXPA all fail, so nobody gets in by accident.
export async function loadDirectory(env: Env): Promise<Directory> {
  if (memory && memory.until > Date.now()) return memory.directory;
  const offices = (await env.DIRECTORY.get<Office[]>(KEY, 'json')) ?? (await refreshDirectory(env));
  const all: Offices = new Map(offices.map((office) => [office.id, office]));
  memory = { until: Date.now() + FRESH_FOR, directory: { all, open: openTo(env.OPEN_TO, all) } };
  return memory.directory;
}

export async function refreshDirectory(env: Env): Promise<Office[]> {
  const offices = await fetchOffices(env);
  for (const type of ['ai', 'region', 'mc', 'lc'] as const) {
    if (!offices.some((office) => office.type === type)) throw new Error(`EXPA lists no office of type ${type}`);
  }
  await env.DIRECTORY.put(KEY, JSON.stringify(offices));
  return offices;
}

export function openTo(names: string, all: Offices): Offices {
  const list = names
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
  if (list.length === 0) return all;
  return new Map(
    [...all].filter(([id]) => {
      const mc = mcOf(id, all);
      return !mc || list.includes(mc.name);
    }),
  );
}
