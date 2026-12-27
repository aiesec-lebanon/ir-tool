import { lc } from '../fake-expa/world.ts';
import { expect, test } from './test.ts';

const NOTE = 'They want two more places in spring.';

// Without `open`, because a browser rightly complains about a refused or an offline request.
test('what somebody wrote survives everything but throwing it away', async ({ page }) => {
  await page.goto(`/api/auth/login?to=${encodeURIComponent(`/o/${lc('Beirut')}?log=1&with=${lc('Cairo')}`)}`);
  await page.locator('a[href*="code=yara&"]').click();
  const panel = page.getByRole('dialog', { name: 'Log a conversation' });
  const notes = panel.getByLabel('Notes');
  const save = panel.getByRole('button', { name: 'Save conversation' });
  const problem = panel.getByRole('alert');
  await panel.getByText('Call', { exact: true }).click();
  await panel.getByText('Relationship', { exact: true }).click();
  await notes.fill(NOTE);
  await panel.getByText('Nothing', { exact: true }).click();

  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Keep writing' }).click();
  await expect(notes).toHaveValue(NOTE);

  await page.reload();
  await expect(notes).toHaveValue(NOTE);

  await page.route('**/communications', (route) => route.fulfill({ status: 422, json: { error: 'invalid' } }));
  await save.click();
  await expect(problem).toHaveText('Not saved. Your text is still here. Try again.');
  await page.unroute('**/communications');

  await page.context().setOffline(true);
  await save.click();
  await expect(problem).toHaveText('You are offline. Your text is safe here.');
  await expect(notes).toHaveValue(NOTE);
  await page.context().setOffline(false);

  await page.context().clearCookies();
  await save.click();
  await expect(page).toHaveURL(/signin/);
  await page.getByRole('link', { name: 'Sign in with AIESEC' }).click();
  await page.locator('a[href*="code=yara&"]').click();
  await expect(notes).toHaveValue(NOTE);

  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Throw away' }).click();
  await page.getByRole('link', { name: 'Log a conversation' }).click();
  await expect(notes).toHaveValue('');
});

test('signing out takes along what was not sent', async ({ page }) => {
  const office = `/o/${lc('Beirut')}`;
  await page.goto(`/api/auth/login?to=${encodeURIComponent(`${office}?log=1`)}`);
  await page.locator('a[href*="code=rami&"]').click();
  await page.getByLabel('Notes').fill(NOTE);
  await page.goto(office);
  const kept = () => page.evaluate((note) => JSON.stringify(sessionStorage).includes(note), NOTE);
  expect(await kept()).toBe(true);
  await page.getByRole('button', { name: /^Account/ }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/signin/);
  expect(await kept()).toBe(false);
});
