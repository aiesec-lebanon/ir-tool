import { lc, mc, type PEOPLE } from '../fake-expa/world.ts';
import { expect, test } from './test.ts';

const [LEBANON, BEIRUT] = [`/o/${mc('Lebanon')}`, `/o/${lc('Beirut')}`];
const PAGES: [keyof typeof PEOPLE | null, string][] = [
  [null, '/signin'],
  [null, '/status'],
  [null, '/how-it-works/lc'],
  ['sara', '/choose'],
  ['yara', '/bugs'],
  ['lina', `${LEBANON}?view=list`],
  ['yara', `${BEIRUT}?view=list`],
  ['lina', `${LEBANON}/lcs`],
  ['lina', `${LEBANON}/insights`],
  ['yara', `${BEIRUT}/insights`],
  ['lina', `${LEBANON}/partners/${mc('Egypt')}`],
];
const WIDTHS = [320, 390, 768, 1024, 1180, 1277, 1440, 1920];

/** What makes the page wider than the window, or stands over the next column. */
function tooWide() {
  const { scrollWidth, clientWidth } = document.documentElement;
  const cells = [...document.querySelectorAll('main :is(th, td)')].filter((cell) => {
    if (cell.querySelector('.ae-sr-only')) return false;
    const words = document.createRange();
    words.selectNodeContents(cell);
    const isCut = [cell, ...cell.querySelectorAll('*')].some((e) => getComputedStyle(e).textOverflow === 'ellipsis');
    return !isCut && words.getBoundingClientRect().right > cell.getBoundingClientRect().right + 1;
  });
  return [...(scrollWidth > clientWidth ? ['the page'] : []), ...cells.map(({ textContent }) => textContent)];
}

for (const [person, path] of PAGES)
  test(`${path} fits every width`, async ({ open }) => {
    const page = await open(person, path);
    await expect(page.locator('main [aria-busy="true"]')).toHaveCount(0);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      await expect.poll(() => page.evaluate(tooWide), { message: `${width} px`, timeout: 2_000 }).toEqual([]);
    }
  });
