import { type Entry, plain } from '../search/find.ts';

const OFFERS = 2;

/** As an answer remembers it, so one answer counts for every row with that name. */
export const nameKey = (text: string) =>
  plain(text)
    .replace(/^aiesec( in)? /, '')
    .replace(/^(mc|lc) | (mc|lc)$/g, '')
    .replace(/\s+/g, ' ');

/** One office, or those it could be, partners first. */
export function readName(text: string, offices: Entry[]): { id: number } | { offers: number[] } {
  const wanted = nameKey(text);
  if (!wanted) return { offers: [] };
  const [city = '', country] = wanted.split(/\s*[,()/]\s*|\s+-\s+/).filter(Boolean);
  const named = offices.filter(({ key }) => key === wanted);
  const fits = named.length > 0 ? named : offices.filter((o) => country && o.key === city && o.countryKey === country);
  const [only] = fits;
  if (only && fits.length === 1) return { id: only.id };
  const close = fits.length > 0 ? fits : nearest(country ? city : wanted, offices);
  return { offers: close.slice(0, OFFERS).map(({ id }) => id) };
}

function nearest(wanted: string, offices: Entry[]): Entry[] {
  const most = Math.max(1, Math.floor(wanted.length / 4));
  return offices
    .map((office) => ({
      office,
      far: wanted.length > 2 && office.key.startsWith(wanted) ? 1 : distance(wanted, office.key, most),
    }))
    .filter(({ far }) => far <= most)
    .sort((a, b) => a.far - b.far)
    .map(({ office }) => office);
}

/** How many letters differ. */
function distance(a: string, b: string, most: number): number {
  if (Math.abs(a.length - b.length) > most) return Number.POSITIVE_INFINITY;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      const changed = (row[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1);
      next.push(Math.min((row[j] ?? 0) + 1, (next[j - 1] ?? 0) + 1, changed));
    }
    row = next;
  }
  return row[b.length] ?? 0;
}
