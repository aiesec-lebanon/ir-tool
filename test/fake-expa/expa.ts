import { OFFICES, PEOPLE, sent } from './world.ts';

export const FAKE = { clientId: 'fake-client', clientSecret: 'fake-secret', serviceToken: 'fake-service-token' };
const PROGRAMME_ID = { gv: '7', gta: '8', gte: '9' } as const;
const SENDER_FILTERS = ['person_home_mc', 'person_home_lc'] as const;
const STAGE_BY_FILTER = { created_at: 0, date_approved: 1, date_realized: 2 } as const;

const json = (body: unknown, status = 200) => Response.json(body, { status });

export async function fakeExpa(request: Request): Promise<Response> {
  const url = new URL(request.url);
  switch (`${request.method} ${url.pathname}`) {
    case 'GET /oauth/authorize':
      return signInPage(url.searchParams);
    case 'POST /oauth/token':
      return token(new URLSearchParams(await request.text()));
    case 'POST /graphql':
      return graphql(request.headers.get('authorization') ?? '', await request.json());
    case 'GET /v2/applications/analyze.json':
      return analytics(url.searchParams);
    default:
      return json({ error: 'not_found' }, 404);
  }
}

function signInPage(query: URLSearchParams) {
  const back = new URL(query.get('redirect_uri') ?? 'http://localhost:5173/api/auth/callback');
  const choice = (code: string, text: string) => {
    back.search = new URLSearchParams({ code, state: query.get('state') ?? '' }).toString();
    return `<li><a href="${back.href.replaceAll('&', '&amp;')}">${text}</a></li>`;
  };
  const people = Object.entries(PEOPLE).map(([key, p]) => choice(key, `${p.name}, ${p.note}`));
  return new Response(
    `<!doctype html><title>Fake EXPA</title><h1>Fake EXPA: who are you?</h1><ul>${people.join('')}${choice('broken', 'EXPA breaks')}</ul>`,
    { headers: { 'content-type': 'text/html; charset=utf-8' } },
  );
}

function token(form: URLSearchParams) {
  if (form.get('client_id') !== FAKE.clientId || form.get('client_secret') !== FAKE.clientSecret) {
    return json({ error: 'invalid_client' }, 401);
  }
  const code = form.get('code') ?? '';
  if (code === 'broken') return json({ error: 'server_error' }, 500);
  if (!PEOPLE[code]) return json({ error: 'invalid_grant' }, 400);
  return json({ access_token: `person-${code}`, token_type: 'Bearer', expires_in: 7200, refresh_token: 'unused' });
}

type Variables = {
  page?: number;
  parents?: number[];
  filters?: Partial<Record<(typeof SENDER_FILTERS)[number], number[]>> &
    Partial<Record<keyof typeof STAGE_BY_FILTER, { from: string; to: string }>>;
};

function graphql(authorization: string, { query, variables = {} }: { query: string; variables?: Variables }) {
  const person = PEOPLE[authorization.replace('person-', '')];
  const service = authorization === FAKE.serviceToken;
  if (!person && !service) return json({ error: 'unauthorized' }, 401);

  switch (query.match(/query (\w+)/)?.[1]) {
    case 'Person':
      return json({
        data: {
          currentPerson: {
            id: String(person?.id ?? 999),
            full_name: person?.name ?? 'Service account',
            current_positions: (person?.positions ?? []).map((p, i) => ({
              id: String(i + 1),
              status: 'active',
              start_date: '2026-08-01',
              end_date: p.endedOn,
              title: p.title,
              role: { name: p.role },
              function: null,
              office: { id: String(p.officeId), name: OFFICES.find((o) => o.id === p.officeId)?.name },
            })),
          },
        },
      });
    case 'Offices':
      return json({
        data: {
          committees: page(
            OFFICES.filter((o) => variables.parents?.includes(o.parentId ?? 0)).map((o) => ({
              id: String(o.id),
              name: o.type === 'mc' ? `MC ${o.name}` : o.type === 'lc' ? `AIESEC in ${o.name}` : o.name,
              parent: o.parentId ? { id: String(o.parentId) } : null,
            })),
            variables.page,
          ),
        },
      });
    case 'Outgoing':
      return json({ data: { allOpportunityApplication: page(service ? outgoing(variables) : [], variables.page) } });
    case 'Names':
      return json({
        data: {
          filter: {
            inputFields: [...SENDER_FILTERS, 'programmes', ...Object.keys(STAGE_BY_FILTER)].map((name) => ({ name })),
          },
          opportunity: { fields: ['id', 'title', 'programme', 'home_mc', 'host_lc'].map((name) => ({ name })) },
        },
      });
    default:
      return json({ errors: [{ message: 'The fake EXPA does not know this query' }] });
  }
}

const monthsAgo = (day: string) => {
  const [year, month] = day.split('-').map(Number) as [number, number];
  const now = new Date();
  return (now.getUTCFullYear() - year) * 12 + (now.getUTCMonth() + 1 - month);
};

function outgoing({ filters = {} }: Variables) {
  const filter = (Object.keys(STAGE_BY_FILTER) as (keyof typeof STAGE_BY_FILTER)[]).find((name) => filters[name]);
  if (!filter) return [];
  const ago = monthsAgo(filters[filter]?.from ?? '');
  const from = SENDER_FILTERS.flatMap((name) => filters[name] ?? [])[0] ?? 0;
  return sent(from, STAGE_BY_FILTER[filter], ago).map(({ programme, hostId, hostMcId }) => ({
    opportunity: {
      programme: { id: PROGRAMME_ID[programme] },
      home_mc: { id: String(hostMcId) },
      host_lc: { id: String(hostId) },
    },
  }));
}

function analytics(query: URLSearchParams) {
  if (query.get('access_token') !== FAKE.serviceToken) return json({ error: 'unauthorized' }, 401);
  const ago = monthsAgo(query.get('start_date') ?? '');
  const buckets = (['applied', 'approved', 'realized'] as const).flatMap((name, stage) => {
    const eps = sent(Number(query.get('performance_v3[office_id]')), stage as 0 | 1 | 2, ago);
    return Object.entries(PROGRAMME_ID).map(([programme, id]) => {
      const count = eps.filter((ep) => ep.programme === programme).length;
      return [`o_${name}_${id}`, { doc_count: count, applicants: { value: count } }];
    });
  });
  return json(Object.fromEntries(buckets));
}

function page<T>(rows: T[], current = 1, size = 100) {
  return {
    paging: {
      current_page: current,
      total_pages: Math.max(1, Math.ceil(rows.length / size)),
      total_items: rows.length,
    },
    data: rows.slice((current - 1) * size, current * size),
  };
}
