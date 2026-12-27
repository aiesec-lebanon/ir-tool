import type { Page } from '@playwright/test';
import { lc, mc, type PEOPLE } from '../fake-expa/world.ts';
import { expect, test } from './test.ts';

const [LEBANON, BEIRUT, EGYPT, POLAND] = [mc('Lebanon'), lc('Beirut'), mc('Egypt'), mc('Poland')].map(
  (id) => `/o/${id}`,
);

const INSIGHTS = ['Who has what open', 'EPs sent', 'Conversations'];

/** What the light falls on: its text, or the kind of picture. */
function underTheLight() {
  const light = document.querySelector('.tour__light')?.getBoundingClientRect();
  if (!light) return null;
  const lit = [...document.querySelectorAll('#root :is(svg, img, input, textarea, :not(:has(*)))')].filter((e) => {
    const { left, right, top, bottom, width } = e.getBoundingClientRect();
    const inside = left >= light.left && right <= light.right && top >= light.top && bottom <= light.bottom;
    return width > 0 && inside && !e.closest('.ae-sr-only');
  });
  const onScreen = light.left >= 0 && light.top >= 0 && light.right <= innerWidth && light.bottom <= innerHeight;
  return { onScreen, says: lit.map((e) => e.textContent.trim() || e.tagName).join(' ') };
}

/** The titles of all steps. Fails when one has nothing to show. */
async function walk(page: Page) {
  await expect(page.locator('main h1')).toBeVisible();
  // An office opened for the first time loads 24 months before its tour can start.
  await expect(page.locator('main [aria-busy="true"], main [role="progressbar"]')).toHaveCount(0, { timeout: 20_000 });
  await page.getByRole('button', { name: 'Tour this page' }).click();
  const card = page.getByRole('dialog');
  const next = card.getByRole('button', { name: 'Next' });
  const titles: string[] = [];
  for (;;) {
    const title = await card.getByRole('heading').innerText();
    titles.push(title);
    await expect(async () => {
      const lit = await page.evaluate(underTheLight);
      expect(lit?.onScreen, title).toBe(true);
      expect(lit?.says, title).toMatch(title === 'Log a conversation' ? /Log/ : /\w/);
    }).toPass({ timeout: 3_000 });
    if (!(await next.isVisible())) break;
    await next.click();
  }
  await page.keyboard.press('Escape');
  return titles;
}

const TOURS: [keyof typeof PEOPLE, string, string[]][] = [
  ['lina', `${LEBANON}?view=map`, ['Follow-ups', 'Log a conversation']],
  ['lina', `${LEBANON}?view=list`, ['Follow-ups', 'Log a conversation']],
  ['lina', `${LEBANON}/lcs`, []],
  ['lina', `${LEBANON}/insights`, INSIGHTS],
  ['lina', `${LEBANON}/import`, []],
  ['lina', `${LEBANON}/partners/${mc('Egypt')}`, ['The chain']],
  ['lina', `${BEIRUT}`, ['Follow-ups']],
  ['yara', '/bugs', ['What became of it']],
  // Offices with nothing in them: every step has an example to show.
  ['nour', `${EGYPT}`, ['Follow-ups', 'Log a conversation']],
  ['nour', `${EGYPT}/insights`, INSIGHTS],
  ['sara', `${POLAND}`, ['Follow-ups']],
  ['sara', `${POLAND}/lcs`, []],
];
const SIZES = { desktop: [1277, 640], tablet: [820, 1180], phone: [390, 844] } as const;
for (const [size, [width, height]] of Object.entries(SIZES))
  test.describe(size, () => {
    test.use({ viewport: { width, height } });
    for (const [person, path, steps] of TOURS)
      test(`the tour of ${path} lights what it speaks about`, async ({ open }) => {
        const titles = await walk(await open(person, path));
        expect(titles).toEqual(expect.arrayContaining(steps));
        expect(titles.length).toBeGreaterThan(1);
      });
  });

test('an example is not for pressing, and goes when the first real thing comes', async ({ open }) => {
  const office = mc('Czechia');
  const page = await open('jana', `/o/${office}`);
  const examples = page.locator('.example');
  await expect(examples).toHaveCount(2);
  await expect(page.locator('.example[inert]').getByText('Send the draft agreement')).toBeVisible();

  const talk = { type: 'call', topic: 'relationship', programme: null, notes: 'First contact', followUp: null };
  const saved = await page.evaluate(
    async ([path, body]) => {
      const headers = { 'content-type': 'application/json' };
      return (await fetch(path, { method: 'POST', headers, body })).status;
    },
    [
      `/api/offices/${office}/communications`,
      JSON.stringify({ ...talk, partnerId: mc('Egypt'), occurredOn: new Date().toISOString().slice(0, 10) }),
    ] as const,
  );
  expect(saved).toBe(201);
  await page.reload();
  await expect(page.locator('.map__node')).toHaveCount(1);
  await expect(examples).toHaveCount(0);
  expect(await walk(page)).toContain('Follow-ups');
  await expect(examples).toHaveCount(0);
});
