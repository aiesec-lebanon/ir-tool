import { type Context, Hono } from 'hono';
import { deleteCookie, getSignedCookie, setSignedCookie } from 'hono/cookie';
import { csrf } from 'hono/csrf';
import { secureHeaders } from 'hono/secure-headers';
import { canEdit, isAdmin, mcOf, officesHeld } from '../shared/access.ts';
import { type Directory, loadDirectory } from './directory.ts';
import { fetchPerson, fetchToken } from './expa.ts';
import { logError, logEvent } from './log.ts';
import { storeFor } from './stores.ts';

/** What someone may open is looked up on every request, so a session only says where they hold a position. */
export type Session = { id: number; name: string; held: number[]; admin?: number[]; exp: number };
export type App = {
  Bindings: Env;
  Variables: { session: Session; directory: Directory; officeId: number; store: ReturnType<typeof storeFor> };
};

const SIGNED_IN_FOR = 24 * 60 * 60;
const TO_SIGN_IN = 10 * 60;
const COOKIE = { prefix: 'host', path: '/', secure: true, httpOnly: true, sameSite: 'Lax' } as const;
type Pending = { state: string; to: string; exp: number };

async function readCookie<T extends { exp: number }>(c: Context<App>, name: string): Promise<T | null> {
  const raw = await getSignedCookie(c, c.env.SESSION_SECRET, name, 'host');
  if (!raw) return null;
  const value = JSON.parse(raw) as T;
  return value.exp > Date.now() ? value : null;
}

const writeCookie = (c: Context<App>, name: string, value: object, seconds: number) =>
  setSignedCookie(c, name, JSON.stringify({ ...value, exp: Date.now() + seconds * 1000 }), c.env.SESSION_SECRET, {
    ...COOKIE,
    maxAge: seconds,
  });

export const readSession = (c: Context<App>) => readCookie<Session>(c, 'session');

/** A page of this site, or the start page. */
export function pathHere(to: string | undefined): string {
  const site = 'https://here.invalid';
  if (!to?.startsWith('/') || !URL.canParse(to, site)) return '/';
  const { origin, pathname, search } = new URL(to, site);
  // "/.//evil.test" stays on this site until it is written without its dot.
  return origin !== site || /^\/(\/|(api|signin)(\/|$))/.test(pathname) ? '/' : pathname + search;
}

const callback = (c: Context<App>) => `${new URL(c.req.url).origin}/api/auth/callback`;

export const auth = new Hono<App>()
  .use(secureHeaders(), csrf())
  .get('/login', async (c) => {
    const state = crypto.randomUUID();
    await writeCookie(c, 'login', { state, to: pathHere(c.req.query('to')) }, TO_SIGN_IN);
    const url = new URL(`${c.env.AIESEC_AUTH_URL}/authorize`);
    url.search = new URLSearchParams({
      response_type: 'code',
      client_id: c.env.AIESEC_CLIENT_ID,
      redirect_uri: callback(c),
      state,
    }).toString();
    return c.redirect(url.href);
  })
  .get('/callback', async (c) => {
    const pending = await readCookie<Pending>(c, 'login');
    deleteCookie(c, 'login', COOKIE);
    const { code, state } = c.req.query();
    if (!pending || !code || state !== pending.state) return c.redirect('/signin?failed=1');
    try {
      const token = await fetchToken(c.env, code, callback(c));
      const { id, name, positions } = await fetchPerson(c.env.GIS_GRAPHQL_URL, token);
      const { all, open } = await loadDirectory(c.env);
      const held = officesHeld(positions, all);
      if (held.length === 0) {
        const what = positions.map(({ role, officeId }) => `${role} at ${officeId}`).join(', ');
        logEvent('no_position_counts', { positions: what || 'none' });
      }
      for (const officeId of held.filter((officeId) => canEdit(held, officeId, open))) {
        const type = all.get(officeId)?.type === 'mc' ? 'mc' : 'lc';
        const self = { id: officeId, type, mcId: mcOf(officeId, all)?.id ?? officeId } as const;
        await storeFor(officeId, all).enter(self, { id, name });
      }
      const admin = positions.filter(isAdmin).map(({ officeId }) => officeId);
      await writeCookie(c, 'session', { id, name, held, admin }, SIGNED_IN_FOR);
      return c.redirect(pending.to);
    } catch (error) {
      logError('sign_in_failed', error);
      return c.redirect('/signin?failed=1');
    }
  })
  .post('/logout', (c) => {
    deleteCookie(c, 'session', COOKIE);
    return c.body(null, 204);
  });
