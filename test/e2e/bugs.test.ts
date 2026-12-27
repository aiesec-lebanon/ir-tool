import { lc, mc } from '../fake-expa/world.ts';
import { expect, test } from './test.ts';

const WHAT = 'The map stays white after I tick a follow-up.';

test('a bug report with a picture reaches the admin, and its status comes back', async ({ open }) => {
  const yara = await open('yara', `/o/${lc('Beirut')}`);
  await yara.getByRole('button', { name: 'Account, Yara Khalil' }).click();
  await yara.getByRole('button', { name: 'Report a bug' }).click();
  await expect(yara).toHaveURL(/\/bugs\?from=/);
  await yara.getByRole('button', { name: 'Send report' }).click();
  await expect(yara.getByText('Say what went wrong.')).toBeVisible();
  await yara.getByLabel('What went wrong').fill(WHAT);
  const buffer = await yara.screenshot();
  await yara.setInputFiles('input[type=file]', { name: 'white-map.png', mimeType: 'image/png', buffer });
  await expect(yara.getByText('white-map.png')).toBeVisible();
  await yara.getByRole('button', { name: 'Send report' }).click();
  const mine = yara.getByRole('listitem').filter({ hasText: WHAT });
  await expect(mine).toContainText('New');

  const omar = await open('omar', `/o/${mc('Lebanon')}`);
  await omar.getByRole('button', { name: 'Account, Omar Khoury, 1 new bug report' }).click();
  await omar.getByRole('button', { name: 'Bug reports, 1 new' }).click();
  const hers = omar.getByRole('listitem').filter({ hasText: WHAT });
  await expect(hers).toContainText('Yara Khalil');
  await expect(hers.getByRole('link', { name: `/o/${lc('Beirut')}` })).toBeVisible();
  const picture = hers.getByRole('img', { name: 'Picture from Yara Khalil' });
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await hers.getByRole('button', { name: 'Fixed' }).click();
  await expect(omar.getByRole('heading', { name: 'No open reports' })).toBeVisible();
  await expect(omar.getByRole('button', { name: 'Account, Omar Khoury', exact: true })).toBeVisible();

  await yara.reload();
  await expect(mine).toContainText('Fixed');
  const lina = await open('lina', '/bugs');
  await expect(lina.getByText('The map stays white after I tick')).toHaveCount(1);
  await expect(lina.locator('.example')).toBeVisible();
});
