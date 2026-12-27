import { infiniteQueryOptions, MutationCache, QueryCache, QueryClient, queryOptions } from '@tanstack/react-query';
import { type ClientResponse, hc, type InferResponseType } from 'hono/client';
import type { Api } from '../worker/index.ts';
import { networkOf } from './offices.ts';
import { isDrawing } from './sync.ts';

const DRAWING_CHECK = 3_000;
const MINUTE = 60_000;

declare global {
  interface Window {
    asked?: Map<string, Promise<Response>>;
  }
}
/** `public/start.js` has asked some of it already. */
const fetchOnce: typeof fetch = (input, init) => {
  const asked = window.asked?.get(`${input}`);
  window.asked?.delete(`${input}`);
  return asked ?? fetch(input, init);
};

export const api = hc<Api>('/', { fetch: fetchOnce }).api;
const office = api.offices[':officeId'];
const param = (officeId: number) => ({ officeId: String(officeId) });

export type Refusal = { error?: string; fields?: string[] };
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly refusal: Refusal,
  ) {
    super(`The server answered ${status}`);
  }
}

type Answer<R> = R extends ClientResponse<infer T, number, string> ? Exclude<T, { error: string }> : never;

export async function ask<R extends ClientResponse<unknown, number, string>>(request: Promise<R>): Promise<Answer<R>> {
  const response = await request;
  if (response.ok) return (await response.json()) as Answer<R>;
  throw new ApiError(response.status, (await response.json().catch(() => ({}))) as Refusal);
}

export type Home = InferResponseType<typeof office.home.$get>;
export type FollowUp = Home['openFollowUps'][number];
export type Partner = Home['partners'][number];
export type Overview = InferResponseType<typeof office.overview.$get, 200>;
export type Insights = InferResponseType<typeof office.insights.$get, 200>;
export type Bug = InferResponseType<typeof api.bugs.$get, 200>[number];
export type Health = InferResponseType<typeof api.health.$get>;
export type Partnership = InferResponseType<(typeof office.partners)[':partnerId']['$get'], 200>;

const signedOut = (error: unknown) => {
  if (!(error instanceof ApiError) || error.status !== 401 || !client.getQueryData(me.queryKey)) return;
  const to = encodeURIComponent(location.pathname + location.search);
  location.assign(`/signin?expired=1&to=${to}`);
};

export const client = new QueryClient({
  queryCache: new QueryCache({ onError: signedOut }),
  mutationCache: new MutationCache({ onError: signedOut }),
  defaultOptions: {
    queries: {
      staleTime: 5 * MINUTE,
      retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status < 500),
    },
  },
});

export const me = queryOptions({
  queryKey: ['me'],
  queryFn: () => ask(api.me.$get()),
  staleTime: Number.POSITIVE_INFINITY,
});
/** All of them for an admin, for everyone else their own. */
export const bugs = queryOptions({
  queryKey: ['bugs'],
  queryFn: () => ask(api.bugs.$get()),
});
/** Also an answer when the tool is down. */
export const health = queryOptions({
  queryKey: ['health'],
  queryFn: async () => (await api.health.$get()).json(),
  refetchInterval: MINUTE,
  retry: false,
});
export const network = queryOptions({
  queryKey: ['offices'],
  queryFn: async () => networkOf(await ask(api.offices.$get())),
  staleTime: Number.POSITIVE_INFINITY,
});
export const home = (officeId: number) =>
  queryOptions({
    queryKey: ['home', officeId],
    queryFn: () => ask(office.home.$get({ param: param(officeId) })),
    refetchInterval: ({ state: { data } }) => data && isDrawing(data) && !data.sync.failed && DRAWING_CHECK,
  });

/** An MC and its LCs, in as many parts as the server makes of them. */
export const overview = (officeId: number) =>
  infiniteQueryOptions({
    queryKey: ['overview', officeId],
    queryFn: ({ pageParam }) => ask(office.overview.$get({ param: param(officeId), query: { from: `${pageParam}` } })),
    initialPageParam: 0,
    getNextPageParam: (last) => last.next,
  });

export const partnership = (officeId: number, partnerId: number, limit?: number) =>
  queryOptions({
    queryKey: ['partnership', officeId, partnerId, ...(limit ? [limit] : [])],
    queryFn: () =>
      ask(
        office.partners[':partnerId'].$get({
          param: { ...param(officeId), partnerId: `${partnerId}` },
          query: { limit: `${limit}` },
        }),
      ),
  });

/** The numbers change with every sync, so its time is part of the key. */
export const insights = (officeId: number, months: number, syncedAt: number | null) =>
  queryOptions({
    queryKey: ['insights', officeId, months, syncedAt],
    queryFn: () => ask(office.insights.$get({ param: param(officeId), query: { months: `${months}` } })),
  });

export const imports = (officeId: number) =>
  queryOptions({
    queryKey: ['imports', officeId],
    queryFn: () => ask(office.imports.$get({ param: param(officeId) })),
  });

export async function download(officeId: number, name: string) {
  const response = await office.export.$get({ param: param(officeId) });
  if (!response.ok) throw new ApiError(response.status, {});
  const link = document.createElement('a');
  link.href = URL.createObjectURL(await response.blob());
  link.download = `${name}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), MINUTE);
}

export async function signOut() {
  await fetch('/api/auth/logout', { method: 'POST' });
  sessionStorage.clear();
  location.assign('/signin');
}
