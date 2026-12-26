import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { getSignedCookie } from 'hono/cookie';
import { csrf } from 'hono/csrf';
import { HTTPException } from 'hono/http-exception';
import { routePath } from 'hono/route';
import { secureHeaders } from 'hono/secure-headers';
import type { z } from 'zod';
import { canEdit, canPartner, canView } from '../shared/access.ts';
import { followUpPatch, newCommunication, wholeId } from '../shared/domain.ts';
import { type Directory, loadDirectory, refreshDirectory } from './directory.ts';
import { logError } from './log.ts';
import { storeFor } from './stores.ts';

export { OfficeStore } from './office-store.ts';

export type Session = { id: number; name: string; held: number[]; exp: number };
type App = {
  Bindings: Env;
  Variables: { session: Session; directory: Directory; officeId: number; store: ReturnType<typeof storeFor> };
};

// The free plan allows 50 calls per request.
const OFFICES_PER_ANSWER = 40;

// A refusal names fields, never values: notes must not end up in a log.
const body = <T extends z.ZodType>(schema: T) =>
  zValidator('json', schema, (result, c) => {
    if (result.success) return;
    const fields = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
    return c.json({ error: 'invalid' as const, fields }, 422);
  });

const api = new Hono<App>()
  .use(secureHeaders(), csrf(), bodyLimit({ maxSize: 1024 * 1024 }))
  .use(async (c, next) => {
    const raw = await getSignedCookie(c, c.env.SESSION_SECRET, 'session', 'host');
    const session = raw ? (JSON.parse(raw) as Session) : null;
    if (!session || session.exp < Date.now()) throw new HTTPException(401);
    c.set('session', session);
    c.set('directory', await loadDirectory(c.env));
    await next();
  })
  // The only way to an office's database.
  .use('/offices/:officeId/*', async (c, next) => {
    const officeId = wholeId.safeParse(c.req.param('officeId'));
    const allowed = c.req.method === 'GET' ? canView : canEdit;
    const { all, open } = c.var.directory;
    if (!officeId.success || !allowed(c.var.session.held, officeId.data, open)) throw new HTTPException(403);
    c.set('officeId', officeId.data);
    c.set('store', storeFor(officeId.data, all));
    await next();
  })
  .get('/me', (c) => c.json(c.var.session))
  .get('/offices', (c) => {
    if (c.var.session.held.length === 0) throw new HTTPException(403);
    const { all, open } = c.var.directory;
    c.header('cache-control', 'private, max-age=86400');
    return c.json([...all.values()].map((office) => ({ ...office, open: open.has(office.id) })));
  })
  .get('/offices/:officeId/home', async (c) => c.json(await c.var.store.home()))
  .get('/offices/:officeId/overview', async (c) => {
    const { all } = c.var.directory;
    const lcs = [...all.values()].filter((o) => o.type === 'lc' && o.parentId === c.var.officeId);
    const ids = [c.var.officeId, ...lcs.map((lc) => lc.id)];
    const from = Number(c.req.query('from')) || 0;
    const next = from + OFFICES_PER_ANSWER;
    const offices = await Promise.all(
      ids.slice(from, next).map(async (id) => {
        const home = await storeFor(id, all)
          .home()
          .catch((error) => void logError('office_failed', error, { officeId: id }));
        return { id, home: home ?? null };
      }),
    );
    return c.json({ offices, next: next < ids.length ? next : null });
  })
  .get('/offices/:officeId/partners/:partnerId', async (c) => {
    const partnerId = wholeId.safeParse(c.req.param('partnerId'));
    return partnerId.success ? c.json(await c.var.store.partner(partnerId.data)) : c.notFound();
  })
  .post('/offices/:officeId/communications', body(newCommunication), async (c) => {
    const input = c.req.valid('json');
    if (!canPartner(c.var.officeId, input.partnerId, c.var.directory.all))
      return c.json({ error: 'unknown_partner' as const }, 422);
    const result = await c.var.store.log(c.var.session.id, input);
    return 'error' in result ? c.json(result, 422) : c.json(result, 201);
  })
  .patch('/offices/:officeId/follow-ups/:id', body(followUpPatch), async (c) => {
    const id = wholeId.safeParse(c.req.param('id'));
    if (!id.success) return c.notFound();
    const result = await c.var.store.updateFollowUp(id.data, c.req.valid('json'));
    return 'error' in result ? c.json(result, result.error === 'not_found' ? 404 : 422) : c.json(result);
  });

const app = new Hono<App>().route('/api', api);
app.onError((error, c) => {
  if (error instanceof HTTPException) return error.getResponse();
  logError('unexpected', error, { route: routePath(c) });
  return c.json({ error: 'unexpected' }, 500);
});

export type Api = typeof app;
export default {
  fetch: app.fetch,
  scheduled: async (_event, env) => {
    await refreshDirectory(env).catch((error) => logError('offices_failed', error));
  },
} satisfies ExportedHandler<Env>;
