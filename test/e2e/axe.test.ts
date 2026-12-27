import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import type { PEOPLE } from '../fake-expa/world.ts';
import { lc, mc } from '../fake-expa/world.ts';
import { expect, test } from './test.ts';

const [MC, LC] = [`/o/${mc('Lebanon')}`, `/o/${lc('Beirut')}`];
const SHEET = 'Date,Partner,Notes\n30/11/2026,Brasil,They want to renew\n02/12/2026,Poland,Fewer places in summer';

const press = (name: string) => (page: Page) => page.getByRole('button', { name }).click();
const opens = (name: string) => async (page: Page) => {
  await press(name)(page);
  await expect(page.getByRole('dialog')).toBeVisible();
};
const PAGES: Record<
  string,
  [person: keyof typeof PEOPLE | null, path: string, act?: (page: Page) => Promise<unknown>]
> = {
  'sign in': [null, '/signin?failed=1'],
  privacy: [null, '/privacy'],
  status: [null, '/status'],
  'how it works': [null, '/how-it-works'],
  'a guide': [null, '/how-it-works/lc'],
  'not here': [null, '/nothing'],
  'no access': ['karim', '/'],
  'choose an office': ['sara', '/choose'],
  network: ['lina', MC],
  'network as a list': ['lina', MC, press('List')],
  'network to read': ['lina', LC],
  LCs: ['lina', `${MC}/lcs`],
  'network with nobody in it': ['nour', `/o/${mc('Egypt')}`],
  'insights with nothing in them': ['nour', `/o/${mc('Egypt')}/insights`],
  partner: ['lina', `${MC}/partners/${mc('Egypt')}`],
  'partner to read': ['lina', `${LC}/partners/${lc('Cairo')}`],
  insights: ['lina', `${MC}/insights`],
  import: ['lina', `${MC}/import`],
  'a checked sheet': [
    'lina',
    `${MC}/import`,
    async (page) => {
      const file = { name: 'sheet.csv', mimeType: 'text/csv', buffer: Buffer.from(SHEET) };
      await page.setInputFiles('input[type=file]', file);
      await expect(page.getByRole('table')).toBeVisible();
    },
  ],
  'log a conversation': [
    'lina',
    MC,
    async (page) => {
      await page.getByRole('link', { name: 'Log a conversation' }).click();
      await expect(page.getByRole('dialog').getByLabel('Notes')).toBeVisible();
    },
  ],
  'report a bug': ['yara', '/bugs'],
  'bug reports': ['omar', '/bugs'],
  search: ['lina', MC, opens('Search')],
  account: ['lina', MC, opens('Account, Lina Haddad')],
  tour: ['lina', MC, opens('Tour this page')],
};

for (const colorScheme of ['light', 'dark'] as const)
  test.describe(colorScheme, () => {
    test.use({ colorScheme });
    for (const [name, [person, path, act]] of Object.entries(PAGES))
      test(name, async ({ open }) => {
        const page = await open(person, path);
        await act?.(page);
        await expect(page.locator('main [aria-busy="true"]')).toHaveCount(0);
        await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
        // React Aria puts a hidden "Dismiss" button beside the open menu, outside of it.
        const excused = name === 'account' ? ['region'] : [];
        const { violations } = await new AxeBuilder({ page }).disableRules(excused).analyze();
        expect(
          violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target.join(' ')).slice(0, 5)]),
        ).toEqual([]);
      });
  });
