import { readFileSync } from 'node:fs';
import { PROGRAMMES, type Programme, type Status } from '../src/shared/domain.ts';
import type { NewCommunication } from '../src/shared/input.ts';
import { lc, mc, OFFICES, PEOPLE } from '../test/fake-expa/world.ts';

// Fills the local app with invented conversations through its own API. Needs `pnpm demo`.

type Sample = {
  statuses: ({ partner: string } & Record<Programme, Status | null>)[];
  conversations: (Pick<NewCommunication, 'type' | 'topic' | 'programme' | 'notes'> & {
    partner: string;
    by: string;
    daysAgo: number;
    followUp?: { what: string; inDays: number; who: string };
  })[];
};
type Home = {
  partners: (Record<Programme, Status | null> & { id: number; lastOn: string | null })[];
  sync: { lastOkAt: number | null };
};

const APP = process.env.APP ?? 'http://localhost:5173';
const samples: Record<string, Sample> = JSON.parse(
  readFileSync(new URL('../test/fake-expa/sample.json', import.meta.url), 'utf8'),
);

const now = new Date();
const day = (offset: number) =>
  new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + offset)).toISOString().slice(0, 10);
const idOf = (name: string) => (OFFICES.some((o) => o.type === 'mc' && o.name === name) ? mc(name) : lc(name));
const personId = (who: string) => PEOPLE[who]?.id ?? 0;

const cookies = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .join('; ');

async function signIn(person: string) {
  const login = await fetch(`${APP}/api/auth/login`, { redirect: 'manual' });
  const to = new URL(login.headers.get('location') ?? '');
  if (to.hostname !== 'localhost') throw new Error('This app signs in at the real AIESEC. Start it with `pnpm demo`.');
  const state = to.searchParams.get('state');
  const back = await fetch(`${APP}/api/auth/callback?code=${person}&state=${state}`, {
    headers: { cookie: cookies(login) },
    redirect: 'manual',
  });
  const cookie = cookies(back);
  return async <T>(method: string, path: string, body?: object): Promise<T> => {
    const response = await fetch(`${APP}/api${path}`, {
      method,
      headers: { cookie, origin: APP, 'content-type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!response.ok) throw new Error(`${method} ${path} answered ${response.status}: ${await response.text()}`);
    return response.json() as Promise<T>;
  };
}

async function fill([name, { statuses, conversations }]: [string, Sample]) {
  const path = `/offices/${idOf(name)}`;
  const names = new Set(conversations.flatMap(({ by, followUp }) => [by, ...(followUp ? [followUp.who] : [])]));
  const people = new Map<string, Awaited<ReturnType<typeof signIn>>>();
  for (const person of names) people.set(person, await signIn(person));
  const team = [...people.values()];
  const [call] = team;
  if (!call) return;

  let home = await call<Home>('GET', `${path}/home`);
  while (home.sync.lastOkAt === null) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    home = await call<Home>('GET', `${path}/home`);
  }
  if (home.partners.some((partner) => partner.lastOn)) {
    console.log(`${name} has conversations already`);
    return;
  }
  // Everyone does a part: one person may write 60 times a minute.
  let turn = 0;
  for (const { partner, ...programmes } of statuses) {
    const drawn = home.partners.find(({ id }) => id === idOf(partner));
    for (const programme of PROGRAMMES)
      if (programmes[programme] !== (drawn?.[programme] ?? null))
        await team[turn++ % team.length]?.('PUT', `${path}/partners/${idOf(partner)}/programmes/${programme}`, {
          status: programmes[programme],
        });
  }
  for (const { partner, by, daysAgo, followUp, ...conversation } of conversations)
    await people.get(by)?.('POST', `${path}/communications`, {
      ...conversation,
      partnerId: idOf(partner),
      occurredOn: day(-daysAgo),
      followUp: followUp
        ? { what: followUp.what, dueOn: day(followUp.inDays), assigneeId: personId(followUp.who) }
        : null,
    });
  console.log(`${name}: ${conversations.length} conversations`);
}

// Every office has its own database, so they need not wait for each other.
await Promise.all(Object.entries(samples).map(fill));
