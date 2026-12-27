import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { partsOf, ROLES } from '../src/ui/guide/roles.ts';
import { lc, mc } from '../test/fake-expa/world.ts';

// Takes the pictures of the guides at /how-it-works and prints each guide as a PDF.
// Run it after changing a page or its tour. Needs `pnpm demo` and, once, `pnpm seed`.

const APP = process.env.APP ?? 'http://localhost:5173';
const OUT = 'public/guides';
const WIDTH = 1440;
const HEIGHT = 900;

const MC = `/o/${mc('Lebanon')}`;
const LC = `/o/${lc('Beirut')}`;
const SHOTS: Record<string, [person: string, path: string]> = {
  'lc-network': ['yara', LC],
  'lc-partner': ['yara', `${LC}/partners/${lc('Cairo')}`],
  'lc-insights': ['yara', `${LC}/insights`],
  'lc-import': ['yara', `${LC}/import`],
  'mc-network': ['lina', MC],
  'mc-partner': ['lina', `${MC}/partners/${mc('Egypt')}`],
  'mc-lcs': ['lina', `${MC}/lcs`],
  'mc-reads-lc': ['lina', LC],
  'mc-insights': ['lina', `${MC}/insights`],
  'mc-import': ['lina', `${MC}/import`],
  'region-choose': ['sara', '/choose'],
  'ai-choose': ['aiko', '/choose'],
  'read-network': ['aiko', MC],
  'read-lcs': ['aiko', `${MC}/lcs`],
  'read-partner': ['aiko', `${MC}/partners/${mc('Egypt')}`],
  'read-insights': ['aiko', `${MC}/insights`],
  bugs: ['rami', '/bugs'],
};
const SHEET = `Date,Partner,Channel,Topic,Programme,Notes,Next step
30/11/2026,Brasil,Call,Deal,GV,They want to renew for spring,Send the draft
02/12/2026,Kenia,Message,Relationship,,New team. First contact,Set a first call
04/12/2026,Poland,Call,Deal,GV,Fewer places in summer,
09/12/2026,Tunisia,Message,EP case,GTa,The EP changed programme,Check on EXPA
11/12/2026,Indonesia,Call,Relationship,,Happy with the last peak,
15/12/2026,Colombia,Meeting,Deal,GTe,Wants more places,Agree on a goal
16/12/2026,Italy,Call,EP case,GV,Approved. Arrives in March,
18/12/2026,Germany,Call,EP case,GTa,Two EPs wait for a contract,Ask for the dates
`;

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();

async function shoot(shot: string) {
  const [person, path] = SHOTS[shot] ?? [];
  if (!person || !path) throw new Error(`Nobody is named to take ${shot}`);
  const page = await browser.newPage({
    viewport: { width: WIDTH, height: HEIGHT },
    colorScheme: 'light',
    reducedMotion: 'reduce',
  });
  await page.goto(`${APP}/api/auth/login?to=${encodeURIComponent(path)}`);
  await page.locator(`a[href*="code=${person}&"]`).click();
  await page.waitForURL(APP + path);
  await page.locator('main h1').waitFor();
  if (path.endsWith('/import')) {
    const file = { name: 'sheet.csv', mimeType: 'text/csv', buffer: Buffer.from(SHEET) };
    await page.setInputFiles('input[type=file]', file);
    await page.locator('.sheet').waitFor();
  }
  await page.waitForLoadState('networkidle');
  await page.waitForFunction(() => document.querySelector('main [aria-busy="true"]') === null);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${OUT}/${shot}.jpg`, type: 'jpeg', quality: 85 });
  await page.close();
  console.log(`${OUT}/${shot}.jpg`);
}

async function print(role: string) {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, colorScheme: 'light' });
  await page.goto(`${APP}/how-it-works/${role}`, { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    for (const image of document.images) image.loading = 'eager';
    await Promise.all([...document.images].map((image) => image.decode()));
    // Links would point at this computer.
    for (const link of document.querySelectorAll('a')) link.removeAttribute('href');
  });
  await page.pdf({
    path: `${OUT}/${role}.pdf`,
    format: 'A4',
    landscape: true,
    scale: 0.75,
    printBackground: true,
    tagged: true,
    outline: true,
  });
  await page.close();
  console.log(`${OUT}/${role}.pdf`);
}

const shots = [...new Set(ROLES.flatMap((role) => partsOf(role).map(({ shot }) => shot)))];
const SIDE_BY_SIDE = 4;
for (let i = 0; i < shots.length; i += SIDE_BY_SIDE) await Promise.all(shots.slice(i, i + SIDE_BY_SIDE).map(shoot));
await Promise.all(ROLES.map(print));
await browser.close();
