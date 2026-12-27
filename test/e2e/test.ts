import { test as base, expect, type Page } from '@playwright/test';
import type { PEOPLE } from '../fake-expa/world.ts';

type Fixtures = { open: (person: keyof typeof PEOPLE | null, path: string) => Promise<Page> };

/** Opens a page as someone, or signed out. The test fails if a browser complains, also about the security policy. */
export const test = base.extend<Fixtures>({
  open: async ({ browser, contextOptions, colorScheme, viewport }, use) => {
    const complaints: string[] = [];
    const contexts: Awaited<ReturnType<typeof browser.newContext>>[] = [];
    await use(async (person, path) => {
      const context = await browser.newContext({ ...contextOptions, colorScheme, viewport });
      contexts.push(context);
      context.on('console', (message) => message.type() === 'error' && complaints.push(message.text()));
      context.on('weberror', (problem) => complaints.push(problem.error().message));
      const page = await context.newPage();
      if (person === null) await page.goto(path);
      else {
        await page.goto(`/api/auth/login?to=${encodeURIComponent(path)}`);
        await page.locator(`a[href*="code=${person}&"]`).click();
      }
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      return page;
    });
    for (const context of contexts) await context.close();
    expect(complaints).toEqual([]);
  },
});
export { expect };
