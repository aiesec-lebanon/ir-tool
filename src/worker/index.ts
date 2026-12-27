import { zValidator } from '@hono/zod-validator';
import { type Context, Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { csrf } from 'hono/csrf';
import { HTTPException } from 'hono/http-exception';
import { routePath } from 'hono/route';
import { secureHeaders } from 'hono/secure-headers';
import { z } from 'zod';
import { canEdit, canPartner, canView } from '../shared/access.ts';
import { BUG_STATUSES, PROGRAMMES, STATUSES } from '../shared/domain.ts';
import { PERIODS } from '../shared/exchange.ts';
import { communicationPatch, followUpPatch, newBug, newCommunication, newImport, wholeId } from '../shared/input.ts';
import { type App, auth, readSession } from './auth.ts';
import { loadDirectory, refreshDirectory } from './directory.ts';
import { csvOf } from './export.ts';
import { checkHealth, health, recordNight } from './health.ts';
import { logError, logEvent } from './log.ts';
import { SLOW_DOWN } from './office-store.ts';
import { storeFor } from './stores.ts';

export { OfficeStore } from './office-store.ts';

// The free plan allows 50 calls per request.
const OFFICES_PER_ANSWER = 40;

// A refusal names fields, never values: notes must not end up in a log.
const valid = <T extends z.ZodType, From extends 'json' | 'query' | 'form'>(from: From, schema: T) =>
  zValidator(from, schema, (result, c) => {
    if (result.success) return;
    const fields = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
    return c.json({ error: 'invalid' as const, fields }, 422);
  });
const body = <T extends z.ZodType>(schema: T) => valid('json', schema);

const notFound = (c: Context<App>) => c.json({ error: 'not_found' as const }, 404);

const isAdmin = ({ session, directory: { runBy } }: App['Variables']) =>
  runBy !== undefined && (session.admin?.includes(runBy) ?? false);
const JPEG = [0xff, 0xd8, 0xff];

const api = new Hono<App>()
  .use(secureHeaders(), csrf(), bodyLimit({ maxSize: 1024 * 1024 }))
  .use(async (c, next) => {
    const session = await readSession(c);
    if (!session) throw new HTTPException(401);
    c.set('session', session);
    c.set('directory', await loadDirectory(c.env));
    // The next person on this computer finds nothing in the browser's cache.
    c.header('cache-control', 'no-store');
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
  // Reports go to the MC that runs the tool. Whoever holds an office may send one, only its admins read them all.
  .use('/bugs/*', async (c, next) => {
    if (c.var.session.held.length === 0) throw new HTTPException(403);
    const { all, runBy } = c.var.directory;
    if (runBy === undefined) throw new Error('RUN_BY names no MC');
    c.set('store', storeFor(runBy, all));
    await next();
  })
  .get('/bugs', async (c) => c.json(await c.var.store.bugs(isAdmin(c.var) ? null : c.var.session.id)))
  .post('/bugs', valid('form', newBug), async (c) => {
    const { what, page = null, picture } = c.req.valid('form');
    const bytes = picture ? await picture.arrayBuffer() : null;
    if (bytes && !JPEG.every((byte, i) => new Uint8Array(bytes)[i] === byte))
      return c.json({ error: 'invalid' as const, fields: ['picture'] }, 422);
    const { id: reporterId, name: reporterName } = c.var.session;
    const browser = c.req.header('user-agent')?.slice(0, 300) ?? null;
    const result = await c.var.store.reportBug({ what, page, picture: bytes, browser, reporterId, reporterName });
    return 'error' in result ? c.json(result, 422) : c.json(result, 201);
  })
  .use('/bugs/:id/*', async (c, next) => {
    if (!isAdmin(c.var)) throw new HTTPException(403);
    await next();
  })
  .put('/bugs/:id/status', body(z.object({ status: z.enum(BUG_STATUSES) })), async (c) => {
    const id = wholeId.safeParse(c.req.param('id'));
    if (!id.success) return notFound(c);
    return c.json(await c.var.store.setBugStatus(c.var.session.id, id.data, c.req.valid('json').status));
  })
  .get('/bugs/:id/picture', async (c) => {
    const id = wholeId.safeParse(c.req.param('id'));
    const picture = id.success ? await c.var.store.bugPicture(id.data) : null;
    if (!picture) return notFound(c);
    return c.body(picture, 200, { 'content-type': 'image/jpeg', 'content-security-policy': "default-src 'none'" });
  })
  .get('/me', (c) => c.json({ ...c.var.session, admin: isAdmin(c.var) }))
  .get('/offices', (c) => {
    if (c.var.session.held.length === 0) throw new HTTPException(403);
    const { all, open } = c.var.directory;
    c.header('cache-control', 'private, max-age=86400');
    return c.json([...all.values()].map((office) => ({ ...office, open: open.has(office.id) })));
  })
  .get('/offices/:officeId/home', async (c) => c.json(await c.var.store.home()))
  .get(
    '/offices/:officeId/overview',
    valid('query', z.object({ from: z.coerce.number().int().min(0) }).partial()),
    async (c) => {
      const { all } = c.var.directory;
      const lcs = [...all.values()].filter((o) => o.type === 'lc' && o.parentId === c.var.officeId);
      const ids = [c.var.officeId, ...lcs.map((lc) => lc.id)];
      const { from = 0 } = c.req.valid('query');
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
    },
  )
  .get(
    '/offices/:officeId/partners/:partnerId',
    valid('query', z.object({ limit: wholeId.max(1000).optional() })),
    async (c) => {
      const partnerId = wholeId.safeParse(c.req.param('partnerId'));
      if (!partnerId.success) return notFound(c);
      return c.json(await c.var.store.partner(partnerId.data, c.req.valid('query').limit));
    },
  )
  .get(
    '/offices/:officeId/insights',
    valid('query', z.object({ months: z.coerce.number().pipe(z.literal(PERIODS)) })),
    async (c) => c.json(await c.var.store.insights(c.req.valid('query').months)),
  )
  .put(
    '/offices/:officeId/partners/:partnerId/programmes/:programme',
    body(z.object({ status: z.enum(STATUSES).nullable() })),
    async (c) => {
      const partnerId = wholeId.safeParse(c.req.param('partnerId'));
      const programme = z.enum(PROGRAMMES).safeParse(c.req.param('programme'));
      if (!programme.success) return notFound(c);
      if (!partnerId.success || !canPartner(c.var.officeId, partnerId.data, c.var.directory.all))
        return c.json({ error: 'unknown_partner' as const }, 422);
      return c.json(
        await c.var.store.setStatus(c.var.session.id, partnerId.data, programme.data, c.req.valid('json').status),
      );
    },
  )
  .post('/offices/:officeId/communications', body(newCommunication), async (c) => {
    const input = c.req.valid('json');
    if (!canPartner(c.var.officeId, input.partnerId, c.var.directory.all))
      return c.json({ error: 'unknown_partner' as const }, 422);
    const result = await c.var.store.log(c.var.session.id, input);
    return 'error' in result ? c.json(result, 422) : c.json(result, 201);
  })
  .patch('/offices/:officeId/communications/:id', body(communicationPatch), async (c) => {
    const id = wholeId.safeParse(c.req.param('id'));
    if (!id.success) return notFound(c);
    const changes = c.req.valid('json');
    if (changes.partnerId && !canPartner(c.var.officeId, changes.partnerId, c.var.directory.all))
      return c.json({ error: 'unknown_partner' as const }, 422);
    const result = await c.var.store.changeCommunication(c.var.session.id, id.data, changes);
    return 'error' in result ? c.json(result, result.error === 'not_found' ? 404 : 422) : c.json(result);
  })
  .delete('/offices/:officeId/communications/:id', async (c) => {
    const id = wholeId.safeParse(c.req.param('id'));
    return id.success ? c.json(await c.var.store.deleteCommunication(c.var.session.id, id.data)) : notFound(c);
  })
  .get('/offices/:officeId/export', async (c) => {
    const { directory, officeId, session, store } = c.var;
    // Who may only read may not take a copy along.
    if (!canEdit(session.held, officeId, directory.open)) throw new HTTPException(403);
    const csv = csvOf(await store.talks(), directory.all);
    logEvent('export', { officeId, personId: session.id });
    return c.body(csv, 200, {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': 'attachment; filename="conversations.csv"',
    });
  })
  .get('/offices/:officeId/imports', async (c) => c.json(await c.var.store.imports()))
  .post('/offices/:officeId/imports', body(newImport), async (c) => {
    const { talks } = c.req.valid('json');
    const partners = new Set(talks.map(({ partnerId }) => partnerId));
    if (![...partners].every((id) => canPartner(c.var.officeId, id, c.var.directory.all)))
      return c.json({ error: 'unknown_partner' as const }, 422);
    const result = await c.var.store.import(c.var.session.id, talks);
    return 'error' in result ? c.json(result, 422) : c.json(result, 201);
  })
  .delete('/offices/:officeId/imports/:id', async (c) => {
    const id = wholeId.safeParse(c.req.param('id'));
    return id.success ? c.json(await c.var.store.takeBack(c.var.session.id, id.data)) : notFound(c);
  })
  .delete('/offices/:officeId/partners/:partnerId', async (c) => {
    const partnerId = wholeId.safeParse(c.req.param('partnerId'));
    return partnerId.success ? c.json(await c.var.store.removePartner(c.var.session.id, partnerId.data)) : notFound(c);
  })
  .patch('/offices/:officeId/follow-ups/:id', body(followUpPatch), async (c) => {
    const id = wholeId.safeParse(c.req.param('id'));
    if (!id.success) return notFound(c);
    const result = await c.var.store.updateFollowUp(c.var.session.id, id.data, c.req.valid('json'));
    return 'error' in result ? c.json(result, result.error === 'not_found' ? 404 : 422) : c.json(result);
  });

const app = new Hono<App>().route('/api/health', health).route('/api/auth', auth).route('/api', api);
app.onError((error, c) => {
  if (error instanceof HTTPException) return error.getResponse();
  if (error.message === SLOW_DOWN) return c.json({ error: SLOW_DOWN }, 429);
  logError('unexpected', error, { route: routePath(c) });
  return c.json({ error: 'unexpected' }, 500);
});

export type Api = typeof app;
export default {
  fetch: app.fetch,
  scheduled: async ({ scheduledTime }, env) => {
    const at = new Date(scheduledTime);
    if (at.getUTCHours() !== 0 || at.getUTCMinutes() !== 15) return void (await checkHealth(env));
    const ok = await refreshDirectory(env)
      .then(() => true)
      .catch((error) => {
        logError('offices_failed', error);
        return false;
      });
    await recordNight(env, ok);
  },
} satisfies ExportedHandler<Env>;
