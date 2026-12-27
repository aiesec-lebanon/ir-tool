import { env, exports } from 'cloudflare:workers';
import { generateSignedCookie } from 'hono/cookie';
import { loadDirectory } from '../../src/worker/directory.ts';
import { storeFor } from '../../src/worker/stores.ts';
import { mc } from '../fake-expa/world.ts';

/** Asks the API as someone who holds these offices. */
export async function as(held: number[], id = 1, exp = Date.now() + 60_000, admin?: number[]) {
  const session = JSON.stringify({ id, name: 'Test', held, exp, admin });
  const cookie = await generateSignedCookie('session', session, env.SESSION_SECRET, {
    prefix: 'host',
    path: '/',
    secure: true,
  });
  return (method: string, path: string, body?: unknown) =>
    exports.default.fetch(`https://ir.test/api${path}`, {
      method,
      headers: {
        cookie: cookie.split(';')[0] as string,
        origin: 'https://ir.test',
        ...(body instanceof FormData ? {} : { 'content-type': 'application/json' }),
      },
      ...(body ? { body: body instanceof FormData ? body : JSON.stringify(body) } : {}),
    });
}
export const store = async (officeId: number) => storeFor(officeId, (await loadDirectory(env)).all);
export const enter = async (officeId: number, id: number) =>
  (await store(officeId)).enter(
    { id: officeId, type: officeId > 1000 ? 'lc' : 'mc', mcId: mc('Lebanon') },
    { id, name: `P${id}` },
  );
