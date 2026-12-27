import type { Page } from '@playwright/test';
import { lc, mc } from '../fake-expa/world.ts';
import { expect, test } from './test.ts';

const MC = `/o/${mc('Lebanon')}`;
const focused = (page: Page) => page.locator(':focus');

async function tabTo(page: Page, name: RegExp) {
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab');
    if (
      await focused(page).evaluate((e, name) => new RegExp(name).test(e.ariaLabel ?? e.textContent ?? ''), name.source)
    )
      return;
  }
  throw new Error(`Tab never reaches ${name}`);
}

test('the focus never gets lost', async ({ open }) => {
  const page = await open('dana', `/o/${lc('Byblos')}`);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(focused(page)).toHaveRole('heading');

  const ticks = page.getByRole('button', { name: /^Mark done/ });
  const next = await ticks.nth(1).getAttribute('aria-label');
  await ticks.first().press('Space');
  await expect(focused(page)).toHaveAttribute('aria-label', next ?? '');
  await page.getByRole('button', { name: 'Undo' }).press('Enter');
  await expect(focused(page)).toHaveRole('heading');

  await page.getByRole('button', { name: 'List' }).press('Enter');
  await expect(page.getByRole('table')).toBeVisible();
  await expect(focused(page)).toHaveText('List');

  await page.getByRole('row').nth(1).getByRole('link').press('Enter');
  await expect(page).toHaveURL(/partners/);
  await expect(focused(page)).toHaveRole('heading');
  const name = await page.getByRole('heading', { level: 1 }).textContent();
  await expect(page).toHaveTitle(new RegExp(`(^|\\) )${name}, AIESEC IR$`));
});

test('a conversation is logged without a mouse', async ({ open }) => {
  const page = await open('dana', `/o/${lc('Byblos')}`);
  const { keyboard } = page;
  await tabTo(page, /^Log a conversation/);
  await keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: /^With/ }).press('Enter');
  await keyboard.type('Lima');
  await keyboard.press('Enter');
  await page.getByRole('radio', { name: 'Call' }).press('Space');
  await page.getByRole('radio', { name: 'Relationship' }).press('Space');
  await page.getByRole('button', { name: 'Pick a day' }).press('Enter');
  await expect(focused(page)).toHaveRole('button');
  await expect(focused(page)).toHaveAccessibleName(/^Today/);
  await keyboard.press('ArrowRight');
  await keyboard.press('Enter');
  await keyboard.type('Ask about May');
  await keyboard.press('Control+Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Mark done: Ask about May' })).toBeVisible();
});

test.describe('at 200% zoom', () => {
  test.use({ viewport: { width: 640, height: 400 } });
  for (const path of ['', '/lcs', '/insights'])
    test(`nothing with the focus is behind the tabs: ${path || 'network'}`, async ({ open }) => {
      const page = await open('lina', MC + path);
      await expect(page.locator('main [aria-busy="true"]')).toHaveCount(0);
      const tabs = await page.getByRole('navigation', { name: 'Main' }).boundingBox();
      for (let i = 0; i < 60; i++) {
        await page.keyboard.press('Tab');
        const bottom = await focused(page).evaluate((e) =>
          e.closest('.tabs') ? null : e.getBoundingClientRect().bottom,
        );
        if (bottom === null) break;
        expect(bottom, `after ${i + 1} tabs`).toBeLessThanOrEqual(tabs?.y ?? 0);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(640);
    });
});
