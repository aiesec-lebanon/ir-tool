import type { Office, Position } from '../shared/access.ts';
import type { Programme } from '../shared/domain.ts';
import type { Stage } from '../shared/exchange.ts';

type Gis = { GIS_GRAPHQL_URL: string; GIS_SERVICE_TOKEN: string };

const PROGRAMME_BY_EXPA_ID: Record<string, Programme> = { '7': 'gv', '8': 'gta', '9': 'gte' };
// The dates EXPA itself counts by.
const DATE_FIELD = {
  applied: 'created_at',
  approved: 'date_approved',
  realized: 'date_realized',
} as const satisfies Record<Stage, string>;
const SENDER_FIELD = { mc: 'person_home_mc', lc: 'person_home_lc' } as const;
export const FILTERS = [...Object.values(SENDER_FIELD), 'programmes', ...Object.values(DATE_FIELD)];

export async function graphql<T>(url: string, token: string, query: string, variables: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: token },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`EXPA answered ${res.status}`);
  const body = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (!body.data || body.errors?.length) throw new Error(`EXPA error: ${body.errors?.[0]?.message ?? 'no data'}`);
  return body.data;
}

const PERSON = `query Person {
  currentPerson {
    id full_name
    current_positions { title status start_date end_date role { name } function { name } office { id } }
  }
}`;

type ExpaPosition = {
  title: string | null;
  status: string | null;
  start_date: string | null;
  end_date: string | null;
  role: { name: string } | null;
  function: { name: string | null } | null;
  office: { id: string } | null;
};

// EXPA often leaves a finished position "active", so its dates decide too.
function holdsToday({ status, start_date, end_date }: ExpaPosition) {
  const today = new Date().toISOString().slice(0, 10);
  const started = !start_date || start_date.slice(0, 10) <= today;
  const ended = end_date ? end_date.slice(0, 10) < today : false;
  return (status ?? 'active').toLowerCase() === 'active' && started && !ended;
}

export async function fetchPerson(
  url: string,
  token: string,
): Promise<{ id: number; name: string; positions: Position[] }> {
  const { currentPerson } = await graphql<{
    currentPerson: { id: string; full_name: string | null; current_positions: ExpaPosition[] | null };
  }>(url, token, PERSON, {});
  const id = Number(currentPerson.id);
  if (!Number.isInteger(id) || id <= 0) throw new Error('EXPA named no person');
  return {
    id,
    name: currentPerson.full_name?.trim() || `Person ${id}`,
    positions: (currentPerson.current_positions ?? [])
      .filter(holdsToday)
      .flatMap(({ title, role, function: team, office }) =>
        office
          ? [
              {
                officeId: Number(office.id),
                role: role?.name ?? '',
                title: title?.trim() ?? '',
                team: team?.name ?? '',
              },
            ]
          : [],
      ),
  };
}

export async function fetchToken(
  env: { AIESEC_AUTH_URL: string; AIESEC_CLIENT_ID: string; AIESEC_CLIENT_SECRET: string },
  code: string,
  redirectUri: string,
): Promise<string> {
  const res = await fetch(`${env.AIESEC_AUTH_URL}/token`, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: env.AIESEC_CLIENT_ID,
      client_secret: env.AIESEC_CLIENT_SECRET,
      redirect_uri: redirectUri,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`EXPA refused the code with ${res.status}`);
  const { access_token } = (await res.json()) as { access_token?: unknown };
  if (typeof access_token !== 'string' || !access_token) throw new Error('EXPA sent no token');
  return access_token;
}

const OFFICES = `query Offices($parents: [Int], $page: Int) {
  committees(filters: { parent: $parents }, pagination: { page: $page, per_page: 100 }) {
    paging { total_pages }
    data { id name parent { id } }
  }
}`;

const AI: Office = { id: 1626, name: 'AIESEC International', type: 'ai', parentId: null };

// "AIESEC in Lebanon", "MC Lebanon" and "LC AUB (EXP)" are Lebanon and AUB here.
export const placeName = (name: string) =>
  name
    .trim()
    .replace(/^(AIESEC in|MC|LC)\s+/i, '')
    .replace(/\s*\(exp\)$/i, '');

export async function fetchOffices(env: Gis): Promise<Office[]> {
  const offices: Office[] = [AI];
  let parents = [AI.id];
  for (const type of ['region', 'mc', 'lc'] as const) {
    const level: Office[] = [];
    for (let page = 1, pages = 1; page <= pages; page++) {
      const { committees } = await graphql<{
        committees: {
          paging: { total_pages: number };
          data: { id: string; name: string; parent: { id: string } | null }[];
        };
      }>(env.GIS_GRAPHQL_URL, env.GIS_SERVICE_TOKEN, OFFICES, { parents, page });
      pages = committees.paging.total_pages;
      for (const { id, name, parent } of committees.data)
        level.push({ id: Number(id), name: placeName(name), type, parentId: parent ? Number(parent.id) : null });
    }
    offices.push(...level);
    parents = level.map((office) => office.id);
  }
  return offices;
}

// No EP name, email or ID ever leaves EXPA.
const OUTGOING = `query Outgoing($page: Int, $filters: ApplicationFilter) {
  allOpportunityApplication(pagination: { page: $page, per_page: 100 }, filters: $filters) {
    paging { current_page total_pages }
    data { opportunity { programme { id } home_mc { id } host_lc { id } } }
  }
}`;

type Ref = { id: string } | null;
type OutgoingPage = {
  allOpportunityApplication: {
    paging: { current_page: number; total_pages: number };
    data: { opportunity: { programme: Ref; home_mc: Ref; host_lc: Ref } | null }[];
  };
};
export type Sender = { id: number; type: 'mc' | 'lc'; mcId: number };
export type Sent = { programme: Programme; hostId: number; hostMcId: number };

export async function outgoingPage(
  env: Gis,
  from: Sender,
  month: string,
  stage: Stage,
  page: number,
): Promise<{ sent: Sent[]; done: boolean }> {
  const [year, m] = month.split('-').map(Number) as [number, number];
  const lastDay = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const data = await graphql<OutgoingPage>(env.GIS_GRAPHQL_URL, env.GIS_SERVICE_TOKEN, OUTGOING, {
    page,
    filters: {
      [SENDER_FIELD[from.type]]: [from.id],
      programmes: [7, 8, 9],
      [DATE_FIELD[stage]]: { from: `${month}-01`, to: `${month}-${lastDay}T23:59:59Z` },
    },
  });
  const { paging, data: rows } = data.allOpportunityApplication;
  const sent = rows.flatMap(({ opportunity }): Sent[] => {
    const programme = PROGRAMME_BY_EXPA_ID[opportunity?.programme?.id ?? ''];
    const hostMcId = Number(opportunity?.home_mc?.id);
    if (!programme || !hostMcId || hostMcId === from.mcId) return [];
    return [{ programme, hostMcId, hostId: Number(opportunity?.host_lc?.id) || hostMcId }];
  });
  return { sent, done: paging.current_page >= paging.total_pages };
}
