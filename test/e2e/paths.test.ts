import type { Page } from '@playwright/test';
import type { Office } from '../../src/shared/access.ts';
import { lc, mc } from '../fake-expa/world.ts';
import { expect, test } from './test.ts';

const [BEIRUT, BYBLOS, LIMA] = [lc('Beirut'), lc('Byblos'), lc('Lima')];
const NOTE = 'They can host three EPs in March.';
const NEXT = 'Send the three profiles';

async function expectNoWayToChange(page: Page) {
  const ways = /mark done|log a conversation|what happened next|remove ir partner|change|import|download/i;
  for (const role of ['button', 'link'] as const) await expect(page.getByRole(role, { name: ways })).toHaveCount(0);
}

test('an LCVP logs, ticks, undoes and ticks, and the MC only reads it', async ({ open }) => {
  const yara = await open('yara', '/');
  await expect(yara).toHaveURL(`/o/${BEIRUT}`);
  await yara.getByRole('link', { name: 'Log a conversation' }).click();
  const panel = yara.getByRole('dialog', { name: 'Log a conversation' });
  await panel.getByRole('button', { name: /^With/ }).click();
  await yara.keyboard.type('Lima');
  await yara.keyboard.press('Enter');
  await panel.getByText('Meeting', { exact: true }).click();
  await panel.getByText('EP case', { exact: true }).click();
  await panel.getByRole('button', { name: 'Global Volunteer' }).click();
  await panel.getByLabel('Notes').fill(NOTE);
  await panel.getByText('Tomorrow', { exact: true }).click();
  await yara.keyboard.type(NEXT);
  await panel.getByRole('button', { name: 'Save conversation' }).click();
  await expect(panel).toBeHidden();

  const tick = yara.getByRole('button', { name: `Mark done: ${NEXT}` });
  await tick.click();
  await expect(tick).toHaveCount(0);
  await yara.getByRole('button', { name: 'Undo' }).click();
  await expect(tick).toBeVisible();

  const lina = await open('lina', `/o/${BEIRUT}`);
  await expect(lina.getByText('View only')).toBeVisible();
  await expect(lina.getByText(NEXT)).toBeVisible();
  await expectNoWayToChange(lina);

  await tick.click();
  await expect(tick).toHaveCount(0);
  await yara.reload();
  await expect(yara.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(yara.getByText(NEXT)).toHaveCount(0);

  await lina.goto(`/o/${BEIRUT}/partners/${LIMA}`);
  await expect(lina.getByText(NOTE)).toBeVisible();
  await expectNoWayToChange(lina);
  const headers = { origin: new URL(lina.url()).origin };
  const change = (page: typeof lina) =>
    page.request.put(`/api/offices/${BEIRUT}/partners/${LIMA}/programmes/gv`, { headers, data: { status: 'active' } });
  expect((await change(lina)).status()).toBe(403);
  expect((await change(yara)).status()).toBe(200);
});

test('an LC finds no way to a sister LC', async ({ open }) => {
  const page = await open('yara', `/o/${BYBLOS}`);
  await expect(page).toHaveURL('/no-access');

  await page.goto('/choose');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText('Byblos')).toHaveCount(0);

  await page.goto(`/o/${BEIRUT}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText('Byblos')).toHaveCount(0);
  await page.keyboard.press('Control+k');
  await page.keyboard.type('Byblos');
  await expect(page.getByRole('option')).toHaveCount(0);

  for (const path of ['home', `partners/${LIMA}`, 'insights?months=12', 'export'])
    expect((await page.request.get(`/api/offices/${BYBLOS}/${path}`)).status(), path).toBe(403);
});

test('with one MC to read, its LCs stand on the same page', async ({ open }) => {
  const page = await open('aiko', '/choose');
  await expect(page.getByRole('heading', { name: 'Europe' })).toBeVisible();
  const lebanon = mc('Lebanon');
  await page.route('**/api/offices', async (route) => {
    const offices: (Office & { open: boolean })[] = await (await route.fetch()).json();
    const isOpen = ({ id, type, parentId }: Office) =>
      type === 'ai' || type === 'region' || id === lebanon || parentId === lebanon;
    await route.fulfill({ json: offices.map((office) => ({ ...office, open: isOpen(office) })) });
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'AIESEC in Lebanon and its LCs' })).toBeVisible();
  await expect(page.getByRole('row')).toHaveCount(7);
  await expect(page.getByRole('row', { name: /^Zahle/ })).toContainText('Nobody has signed in yet');
  await page.getByRole('row').getByRole('link', { name: 'Beirut' }).click();
  await expect(page).toHaveURL(new RegExp(`/o/${lc('Beirut')}`));
});
