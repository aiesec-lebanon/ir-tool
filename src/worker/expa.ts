import type { Office, Position } from '../shared/access.ts';
import type { Programme } from '../shared/domain.ts';
import type { Stage } from '../shared/exchange.ts';

type Expa = { EXPA_API_URL: string; EXPA_SERVICE_TOKEN: string };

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
  currentPerson { id full_name current_positions { id role { name } office { id } } }
}`;

export async function fetchPerson(
  url: string,
  token: string,
): Promise<{ id: number; name: string; positions: Position[] }> {
  const { currentPerson } = await graphql<{
    currentPerson: {
      id: string;
      full_name: string;
      current_positions: { role: { name: string } | null; office: { id: string } | null }[];
    };
  }>(url, token, PERSON, {});
  return {
    id: Number(currentPerson.id),
    name: currentPerson.full_name,
    positions: currentPerson.current_positions.flatMap(({ role, office }) =>
      office ? [{ officeId: Number(office.id), role: role?.name ?? '' }] : [],
    ),
  };
}

const OFFICES = `query Offices($page: Int, $tag: String) {
  committees(page: $page, per_page: 100, filters: { tag: $tag }) {
    paging { current_page total_pages }
    data { id name parent { id } }
  }
}`;

export async function fetchOffices(env: Expa): Promise<Office[]> {
  const offices: Office[] = [];
  for (const type of ['ai', 'region', 'mc', 'lc'] as const) {
    for (let page = 1, pages = 1; page <= pages; page++) {
      const { committees } = await graphql<{
        committees: {
          paging: { total_pages: number };
          data: { id: string; name: string; parent: { id: string } | null }[];
        };
      }>(env.EXPA_API_URL, env.EXPA_SERVICE_TOKEN, OFFICES, { page, tag: type.toUpperCase() });
      pages = committees.paging.total_pages;
      for (const { id, name, parent } of committees.data) {
        offices.push({ id: Number(id), name, type, parentId: parent ? Number(parent.id) : null });
      }
    }
  }
  return offices;
}

// No EP name, email or ID ever leaves EXPA.
const OUTGOING = `query Outgoing($page: Int, $filters: ApplicationFilter) {
  allOpportunityApplication(page: $page, per_page: 100, filters: $filters) {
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
  env: Expa,
  from: Sender,
  month: string,
  stage: Stage,
  page: number,
): Promise<{ sent: Sent[]; done: boolean }> {
  const [year, m] = month.split('-').map(Number) as [number, number];
  const lastDay = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const data = await graphql<OutgoingPage>(env.EXPA_API_URL, env.EXPA_SERVICE_TOKEN, OUTGOING, {
    page,
    filters: {
      [SENDER_FIELD[from.type]]: [from.id],
      programmes: [7, 8, 9],
      [DATE_FIELD[stage]]: { from: `${month}-01`, to: `${month}-${lastDay}` },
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
