import { MutationCache, QueryCache, QueryClient, queryOptions } from '@tanstack/react-query';
import { type ClientResponse, hc, type InferResponseType } from 'hono/client';
import type { Api } from '../worker/index.ts';
import { networkOf } from './offices.ts';

export const api = hc<Api>('/').api;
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
      staleTime: 5 * 60_000,
      retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status < 500),
    },
  },
});

export const me = queryOptions({
  queryKey: ['me'],
  queryFn: () => ask(api.me.$get()),
  staleTime: Number.POSITIVE_INFINITY,
});
export const network = queryOptions({
  queryKey: ['offices'],
  queryFn: async () => networkOf(await ask(api.offices.$get())),
  staleTime: Number.POSITIVE_INFINITY,
});
export const home = (officeId: number) =>
  queryOptions({ queryKey: ['home', officeId], queryFn: () => ask(office.home.$get({ param: param(officeId) })) });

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

export async function signOut() {
  await fetch('/auth/logout', { method: 'POST' });
  location.assign('/signin');
}
