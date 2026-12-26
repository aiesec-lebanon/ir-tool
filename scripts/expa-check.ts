import { mkdirSync, writeFileSync } from 'node:fs';
import { PROGRAMMES, type Programme } from '../src/shared/domain.ts';
import { monthsBack, STAGES, type Stage } from '../src/shared/exchange.ts';
import { addTo, type Tally } from '../src/worker/exchange.ts';
import { FILTERS, fetchOffices, fetchPerson, graphql, outgoingPage, type Sender } from '../src/worker/expa.ts';

// Put EXPA_SERVICE_TOKEN in .secrets.expa, then: pnpm expa:check <EXPA office ID of your MC>

const env = {
  EXPA_API_URL: process.env.EXPA_API_URL ?? 'https://gis-api.aiesec.org/graphql',
  EXPA_SERVICE_TOKEN: process.env.EXPA_SERVICE_TOKEN ?? '',
};
const ANALYTICS = process.env.EXPA_ANALYTICS_URL ?? 'https://analytics.api.aiesec.org/v2/applications/analyze.json';
const EXPA_ID = { gv: 7, gta: 8, gte: 9 } as const;
const mcId = Number(process.argv[2]);
if (!env.EXPA_SERVICE_TOKEN || !mcId) {
  console.error('Usage: EXPA_SERVICE_TOKEN in .secrets.expa, then: pnpm expa:check <EXPA office ID of your MC>');
  process.exit(1);
}

const month = monthsBack(2)[1] as string;
const report: { question: string; ok: boolean; answer: string }[] = [];

async function ask(question: string, check: () => Promise<[ok: boolean, answer: string]>) {
  const [ok, answer] = await check().catch((e): [boolean, string] => [
    false,
    e instanceof Error ? e.message : 'failed',
  ]);
  report.push({ question, ok, answer });
  console.log(`${ok ? 'ok  ' : 'LOOK'}  ${question}\n      ${answer}`);
}

const total = (tally: Tally, programmes: readonly Programme[] = PROGRAMMES) =>
  Object.values(tally).reduce((sum, host) => programmes.reduce((n, programme) => n + host[programme], sum), 0);

async function sentBy(from: Sender, stage: Stage) {
  const start = performance.now();
  let tally: Tally = {};
  let pages = 0;
  for (let done = false; !done; ) {
    if (++pages > 40) throw new Error('More than 40 pages for one month');
    const answer = await outgoingPage(env, from, month, stage, pages);
    tally = addTo(tally, answer.sent);
    done = answer.done;
  }
  return { tally, pages, seconds: (performance.now() - start) / 1000 };
}

await ask('Does EXPA accept the token?', async () => {
  const { positions } = await fetchPerson(env.EXPA_API_URL, env.EXPA_SERVICE_TOKEN);
  const roles = [...new Set(positions.map((position) => position.role))];
  return [true, `Yes. Its owner's roles today: ${roles.join(', ') || 'none'}`];
});

await ask('Do the names we use exist?', async () => {
  type Named = { name: string }[];
  const { filter, opportunity } = await graphql<{
    filter: { inputFields: Named } | null;
    opportunity: { fields: Named } | null;
  }>(
    env.EXPA_API_URL,
    env.EXPA_SERVICE_TOKEN,
    `query Names {
      filter: __type(name: "ApplicationFilter") { inputFields { name } }
      opportunity: __type(name: "Opportunity") { fields { name } }
    }`,
    {},
  );
  const missing = (wanted: string[], found: Named = []) => {
    const names = found.map((field) => field.name);
    const gone = wanted.filter((name) => !names.includes(name));
    const near = names.filter((name) => /mc|lc|date|created|programme/.test(name));
    return gone.length > 0 ? [`${gone.join(', ')} is missing. There is: ${near.join(', ')}`] : [];
  };
  const problems = [
    ...missing(FILTERS, filter?.inputFields),
    ...missing(['programme', 'home_mc', 'host_lc'], opportunity?.fields),
  ];
  return [problems.length === 0, problems.join('\n      ') || 'All of them'];
});

const lcs: number[] = [];
await ask('Do we know every MC and LC, and what is above it?', async () => {
  const offices = await fetchOffices(env);
  const [regions, mcs, all] = (['region', 'mc', 'lc'] as const).map((type) => offices.filter((o) => o.type === type));
  const lost = (list = offices, above = offices) => list.filter((o) => !above.some((a) => a.id === o.parentId)).length;
  const sizes = Map.groupBy(all ?? [], (o) => o.parentId);
  const mine = mcs?.find((o) => o.id === mcId);
  lcs.push(...(sizes.get(mcId) ?? []).map((o) => o.id));
  return [
    mine !== undefined && lost(mcs, regions) === 0 && lost(all, mcs) === 0,
    [
      `${mcs?.length} MCs in ${regions?.length} Regions, ${lost(mcs, regions)} without one`,
      `${all?.length} LCs, ${lost(all, mcs)} without an MC. The largest MC has ${Math.max(...[...sizes.values()].map((s) => s.length))}`,
      mine ? `Yours is called "${mine.name}" and has ${lcs.length} LCs` : `There is no MC ${mcId}`,
    ].join('\n      '),
  ];
});

const ours: Partial<Record<Stage, Tally>> = {};
const mc: Sender = { id: mcId, type: 'mc', mcId };
for (const stage of STAGES) {
  await ask(`How many EPs did your MC send in ${month}: ${stage}?`, async () => {
    const { tally, pages, seconds } = await sentBy(mc, stage);
    ours[stage] = tally;
    const hosts = Object.entries(tally);
    const unnamed = hosts.filter(([id, { mcId: hostMc }]) => Number(id) === hostMc);
    return [
      hosts.length === 0 || unnamed.length < hosts.length,
      `${total(tally)} to ${hosts.length} LCs, ${total(Object.fromEntries(unnamed))} of them without an LC. ${(seconds / pages).toFixed(1)} s a page, ${pages} in all`,
    ];
  });
}

await ask('Do your LCs add up to your MC?', async () => {
  let sum = 0;
  for (const id of lcs) sum += total((await sentBy({ id, type: 'lc', mcId }, 'applied')).tally);
  const whole = total(ours.applied ?? {});
  return [sum === whole, `Applied: ${sum} from ${lcs.length} LCs, ${whole} from the MC`];
});

await ask('Do our numbers match EXPA Analytics?', async () => {
  const [year, m] = month.split('-').map(Number) as [number, number];
  const url = new URL(ANALYTICS);
  url.search = new URLSearchParams({
    access_token: env.EXPA_SERVICE_TOKEN,
    start_date: `${month}-01`,
    end_date: `${month}-${new Date(Date.UTC(year, m, 0)).getUTCDate()}`,
    'performance_v3[office_id]': String(mcId),
  }).toString();
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) return [false, `Analytics answered ${res.status}`];
  type Bucket = { doc_count?: number; applicants?: { value?: number } } | undefined;
  const body = (await res.json()) as Record<string, Bucket> & { response?: Record<string, Bucket> };
  const lines = STAGES.flatMap((stage) =>
    PROGRAMMES.map((programme) => {
      const bucket = (body.response ?? body)[`o_${stage}_${EXPA_ID[programme]}`];
      const mine = total(ours[stage] ?? {}, [programme]);
      const people = stage === 'applied' ? `, ${bucket?.applicants?.value ?? '?'} people` : '';
      const text = `${stage} ${programme}: ours ${mine}, EXPA ${bucket?.doc_count ?? '?'}${people}`;
      return { gap: mine - (bucket?.doc_count ?? Number.NaN), text };
    }),
  );
  const answer = lines.map((line) => line.text);
  if (lines.some((line) => line.gap < 0)) {
    answer.push('Ours are lower. EXPA may leave out the day in "to": then outgoingPage has to ask up to the next day');
  }
  return [lines.every((line) => line.gap === 0), answer.join('\n      ')];
});

mkdirSync('docs', { recursive: true });
writeFileSync(
  'docs/expa-check.json',
  `${JSON.stringify({ on: new Date().toISOString().slice(0, 10), month, report }, null, 2)}\n`,
);
const open = report.filter((r) => !r.ok).length;
console.log(`\n${open === 0 ? 'Everything is as planned.' : `${open} to look at.`} Saved in docs/expa-check.json`);
