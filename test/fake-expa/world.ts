import type { Office } from '../../src/shared/access.ts';
import type { Programme } from '../../src/shared/domain.ts';

// An invented AIESEC. Only the IDs of AI and the Regions are real.

const AI = 1626;
const [EUROPE, ASIA_PACIFIC, MIDDLE_EAST_AND_AFRICA, AMERICAS] = [1629, 1630, 1632, 1627] as const;

const NATIONS: Record<number, Record<string, string>> = {
  [EUROPE]: {
    Austria: 'Vienna, Graz',
    Belgium: 'Brussels, Leuven, Ghent',
    Czechia: 'Prague, Brno',
    Denmark: 'Copenhagen, Aarhus',
    Finland: 'Helsinki, Turku',
    France: 'Paris, Lyon, Lille',
    Germany: 'Berlin, Cologne, Munich, Hamburg',
    Greece: 'Athens, Thessaloniki',
    Hungary: 'Budapest, Szeged',
    Italy: 'Milan, Rome, Turin',
    Netherlands: 'Rotterdam, Groningen',
    Norway: 'Oslo, Bergen',
    Poland: 'Warsaw, Krakow, Wroclaw',
    Portugal: 'Lisbon, Porto',
    Romania: 'Bucharest, Iasi',
    Spain: 'Madrid, Barcelona, Valencia',
    Sweden: 'Stockholm, Lund',
  },
  [ASIA_PACIFIC]: {
    Australia: 'Sydney, Melbourne',
    Cambodia: 'Phnom Penh',
    India: 'Delhi, Bangalore, Mumbai, Hyderabad',
    Indonesia: 'Jakarta, Bandung, Yogyakarta',
    Japan: 'Tokyo, Osaka, Kyoto',
    Malaysia: 'Kuala Lumpur, Penang',
    Nepal: 'Kathmandu, Pokhara',
    'New Zealand': 'Auckland, Wellington',
    Philippines: 'Manila, Cebu',
    Singapore: 'Kent Ridge, Jurong',
    'Sri Lanka': 'Colombo, Kandy, Jaffna',
    Thailand: 'Bangkok, Chiang Mai',
    Vietnam: 'Hanoi, Ho Chi Minh City, Da Nang',
  },
  [MIDDLE_EAST_AND_AFRICA]: {
    Cameroon: 'Yaounde, Douala',
    Egypt: 'Cairo, Alexandria, Mansoura',
    Ghana: 'Accra, Kumasi',
    Jordan: 'Amman, Irbid',
    Kenya: 'Nairobi, Mombasa',
    Lebanon: 'Beirut, Byblos, Saida, Tripoli, Zahle',
    Morocco: 'Rabat, Casablanca',
    Nigeria: 'Lagos, Ibadan',
    Rwanda: 'Kigali',
    Senegal: 'Dakar',
    'South Africa': 'Cape Town, Johannesburg',
    Tunisia: 'Tunis, Sfax, Sousse',
    Uganda: 'Kampala, Gulu',
  },
  [AMERICAS]: {
    Argentina: 'Buenos Aires, Rosario',
    Bolivia: 'La Paz, Santa Cruz',
    Brazil: 'São Paulo, Recife, Curitiba',
    Canada: 'Toronto, Montreal, Vancouver',
    Chile: 'Santiago, Valparaiso',
    Colombia: 'Bogotá, Medellin, Cali',
    'Costa Rica': 'San Jose',
    Ecuador: 'Quito, Guayaquil',
    Mexico: 'Guadalajara, Monterrey',
    Panama: 'Colon',
    Peru: 'Lima, Arequipa',
    Uruguay: 'Montevideo',
  },
};

let nextId = 101;
export const OFFICES: Office[] = [
  { id: AI, name: 'AIESEC International', type: 'ai', parentId: null },
  { id: EUROPE, name: 'Europe', type: 'region', parentId: AI },
  { id: ASIA_PACIFIC, name: 'Asia Pacific', type: 'region', parentId: AI },
  { id: MIDDLE_EAST_AND_AFRICA, name: 'Middle East and Africa', type: 'region', parentId: AI },
  { id: AMERICAS, name: 'Americas', type: 'region', parentId: AI },
  ...Object.entries(NATIONS).flatMap(([regionId, nations]) =>
    Object.entries(nations).flatMap(([name, cities]): Office[] => {
      const id = nextId++;
      const lcs = cities
        .split(', ')
        .map((city, i): Office => ({ id: id * 10 + i + 1, name: city, type: 'lc', parentId: id }));
      return [{ id, name, type: 'mc', parentId: Number(regionId) }, ...lcs];
    }),
  ),
];
const officeId = (type: Office['type'], name: string): number => {
  const office = OFFICES.find((o) => o.type === type && o.name === name);
  if (!office) throw new Error(`No ${type} called ${name}`);
  return office.id;
};
export const mc = (name: string) => officeId('mc', name);
export const lc = (name: string) => officeId('lc', name);
const mcOfLc = (id: number) => Math.floor(id / 10);

type Person = {
  id: number;
  name: string;
  note: string;
  positions: { role: string; officeId: number; endedOn: string | null; title: string }[];
};
const at = (
  id: number,
  name: string,
  note: string,
  ...positions: [role: string, officeId: number, endedOn?: string | null, title?: string][]
): Person => ({
  id,
  name,
  note,
  positions: positions.map(([role, officeId, endedOn = null, title = role]) => ({ role, officeId, endedOn, title })),
});
export const PEOPLE: Record<string, Person> = {
  lina: at(1, 'Lina Haddad', 'MC Lebanon', ['MCVP', mc('Lebanon')]),
  omar: at(2, 'Omar Khoury', 'MC Lebanon, gets the bug reports', ['Manager', mc('Lebanon'), null, 'MCM IM']),
  maya: at(3, 'Maya Saad', 'MC Lebanon', ['Manager', mc('Lebanon')]),
  yara: at(10, 'Yara Khalil', 'LCVP in Beirut', ['LCVP', lc('Beirut')]),
  rami: at(9, 'Rami Aoun', 'LCP in Beirut', ['LCP', lc('Beirut')]),
  dana: at(12, 'Dana Farah', 'LCVP in Byblos', ['LCVP', lc('Byblos')]),
  ziad: at(13, 'Ziad Matar', 'LCP in Saida', ['LCP', lc('Saida')]),
  hala: at(14, 'Hala Issa', 'LCVP in Tripoli', ['LCVP', lc('Tripoli')]),
  karim: at(
    8,
    'Karim Nasr',
    'Team Leader in Beirut, no access',
    ['TL', lc('Beirut')],
    ['LCVP', lc('Byblos'), '2026-07-31'],
  ),
  nour: at(4, 'Nour Adel', 'MC Egypt', ['MCP', mc('Egypt')]),
  sara: at(5, 'Sara Lind', 'Region Europe', ['RD', EUROPE]),
  aiko: at(6, 'Aiko Mori', 'AI', ['AIVP', AI]),
  jana: at(7, 'Jana Novak', 'MC Czechia and Region Europe', ['MCVP', mc('Czechia')], ['Manager', EUROPE]),
};

type Year = [applied: number, approved: number, realized: number];
type Eps = Partial<Record<Programme, Year>>;
const THIS_YEAR: Record<string, Eps> = {
  Germany: { gv: [31, 6, 5], gta: [48, 9, 8] },
  Poland: { gv: [40, 11, 9], gte: [22, 6, 5] },
  Italy: { gv: [52, 12, 11], gta: [9, 1, 1] },
  Romania: { gv: [26, 7, 6] },
  Greece: { gv: [21, 6, 6] },
  India: { gv: [88, 21, 17], gta: [61, 14, 11], gte: [30, 8, 7] },
  Indonesia: { gv: [57, 15, 13], gte: [6, 0, 0] },
  Vietnam: { gv: [33, 9, 8], gte: [17, 5, 4] },
  Malaysia: { gv: [7, 0, 0], gta: [19, 4, 3] },
  Philippines: { gv: [24, 5, 5] },
  Egypt: { gv: [112, 18, 14], gta: [20, 3, 2], gte: [41, 7, 6] },
  Tunisia: { gv: [45, 10, 9], gta: [5, 0, 0] },
  Morocco: { gv: [38, 8, 7] },
  Jordan: { gv: [3, 0, 0] },
  Kenya: { gv: [6, 0, 0], gte: [2, 0, 0] },
  Brazil: { gv: [96, 24, 20], gta: [27, 2, 1], gte: [34, 9, 8] },
  Colombia: { gv: [49, 13, 10], gte: [11, 1, 1] },
  Mexico: { gv: [29, 6, 5] },
  Peru: { gv: [17, 4, 3] },
};
const YEAR_BEFORE: Record<string, Eps> = {
  Spain: { gv: [18, 2, 2] },
  Portugal: { gv: [9, 1, 1], gte: [4, 1, 1] },
  Hungary: { gv: [5, 1, 1] },
  Nepal: { gv: [6, 1, 0] },
  Thailand: { gv: [4, 0, 0], gta: [8, 1, 1] },
  Ghana: { gv: [2, 1, 1] },
  Mexico: { gta: [6, 1, 1] },
  Argentina: { gv: [11, 2, 2] },
  'Costa Rica': { gv: [3, 0, 0], gte: [1, 0, 0] },
  Morocco: { gv: [6, 2, 2] },
  Peru: { gv: [5, 1, 1] },
  Greece: { gv: [4, 1, 1] },
};
const BY_LC: Record<string, [thisYear: Record<string, Eps>, yearBefore: Record<string, Eps>]> = {
  Beirut: [
    {
      Cairo: { gv: [34, 6, 5], gte: [14, 3, 2] },
      Alexandria: { gv: [20, 3, 2] },
      Krakow: { gv: [18, 5, 4] },
      Athens: { gv: [9, 3, 3] },
      Milan: { gv: [22, 5, 5] },
      'São Paulo': { gv: [31, 8, 7] },
      Bandung: { gv: [19, 5, 4] },
      Bangalore: { gv: [24, 6, 5], gta: [17, 4, 3], gte: [9, 2, 2] },
      Medellin: { gv: [15, 4, 3] },
      Tunis: { gv: [4, 0, 0] },
    },
    { Casablanca: { gv: [6, 2, 2] }, Lima: { gv: [5, 1, 1] } },
  ],
  Byblos: [
    {
      Cairo: { gv: [15, 3, 2] },
      Mansoura: { gv: [18, 3, 2] },
      Warsaw: { gv: [12, 3, 3], gte: [10, 3, 2] },
      Bucharest: { gv: [14, 4, 3] },
      Delhi: { gv: [20, 5, 4] },
      Rome: { gv: [13, 3, 3] },
    },
    { Porto: { gv: [9, 1, 1] } },
  ],
  Saida: [
    {
      Sfax: { gv: [16, 4, 4] },
      Cairo: { gv: [11, 2, 2], gte: [5, 0, 0] },
      Jakarta: { gv: [14, 4, 3] },
      Berlin: { gta: [19, 4, 3] },
      Hanoi: { gv: [12, 3, 3] },
    },
    {},
  ],
  Tripoli: [
    { Alexandria: { gv: [9, 1, 1] }, Recife: { gv: [12, 3, 2], gta: [6, 0, 0] } },
    { Athens: { gv: [4, 1, 1] } },
  ],
};

type Flow = { from: number; to: number; programme: Programme; year: 0 | 1; counts: Year };
const eps = (sent: Eps) => Object.entries(sent) as [Programme, Year][];
const FLOWS: Flow[] = ([0, 1] as const).flatMap((year) => {
  const known = Object.entries(BY_LC).flatMap(([from, years]) =>
    Object.entries(years[year]).flatMap(([to, sent]) =>
      eps(sent).map(([programme, counts]): Flow => ({ from: lc(from), to: lc(to), programme, year, counts })),
    ),
  );
  const rest = Object.entries([THIS_YEAR, YEAR_BEFORE][year] ?? {}).flatMap(([country, sent]) =>
    eps(sent).map(([programme, total]): Flow => {
      const counted = known.filter((flow) => mcOfLc(flow.to) === mc(country) && flow.programme === programme);
      const left = (stage: 0 | 1 | 2) => counted.reduce((n, flow) => n - flow.counts[stage], total[stage]);
      return { from: lc('Zahle'), to: mc(country) * 10 + 1, programme, year, counts: [left(0), left(1), left(2)] };
    }),
  );
  return [...known, ...rest];
});

const WAVE = [0.6, 1.1, 0.9, 0.8, 1, 1.4, 1.6, 1.3, 1.1, 0.9, 0.7, 0.6];
const share = (total: number, ago: number) => {
  const until = (month: number) => Math.round((total * WAVE.slice(0, month).reduce((a, b) => a + b, 0)) / 12);
  return until(ago + 1) - until(ago);
};

export function sent(officeId: number, stage: 0 | 1 | 2, monthsAgo: number) {
  if (monthsAgo > 23) return [];
  const year = monthsAgo < 12 ? 0 : 1;
  return FLOWS.filter((f) => f.year === year && (f.from === officeId || mcOfLc(f.from) === officeId)).flatMap(
    ({ to, programme, counts }) =>
      Array.from({ length: share(counts[stage], monthsAgo % 12) }, () => ({
        programme,
        hostId: to,
        hostMcId: mcOfLc(to),
      })),
  );
}
