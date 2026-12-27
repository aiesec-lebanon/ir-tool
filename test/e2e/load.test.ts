import { gzipSync } from 'node:zlib';
import { mc } from '../fake-expa/world.ts';
import { expect, test } from './test.ts';

const MOST = 200_000;

test('a first visit loads little, and the map comes in a file of its own', async ({ request, open }) => {
  const start = await (await request.get('/')).text();
  const files = [...start.matchAll(/(?:src|href)="(\/[^"]+\.js)"/g)].map(([, file]) => file as string);
  const sizes = await Promise.all(files.map(async (file) => gzipSync(await (await request.get(file)).body()).length));
  expect(files.length).toBeGreaterThan(1);
  expect(sizes.reduce((sum, size) => sum + size)).toBeLessThan(MOST);

  const page = await open('lina', `/o/${mc('Lebanon')}`);
  await expect(page.locator('.react-flow')).toBeVisible();
  const loaded = await page.evaluate(() => performance.getEntriesByType('resource').map(({ name }) => name));
  const map = loaded.filter((name) => /\/Map-[^/]+\.js$/.test(name)).map((name) => new URL(name).pathname);
  expect(map).toHaveLength(1);
  expect(files).not.toContain(map[0]);
});
