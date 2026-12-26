import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { partsOf, ROLES } from '../../src/ui/guide/roles.ts';

const pagesOf = (role: (typeof ROLES)[number]) => partsOf(role).map(({ page }) => page);

describe('the guides', () => {
  it('have every picture and every PDF', () => {
    const files = ROLES.flatMap((role) => [`${role}.pdf`, ...partsOf(role).map(({ shot }) => `${shot}.jpg`)]);
    expect(files.filter((file) => !existsSync(`public/guides/${file}`))).toEqual([]);
  });

  it('show a role only the pages it can open', () => {
    expect(pagesOf('lc')).not.toContain('lcs');
    for (const role of ['lc', 'mc'] as const) expect(pagesOf(role)).not.toContain('choose');
    for (const role of ['region', 'ai'] as const) expect(pagesOf(role)).not.toContain('import');
  });

  it('tell a Region and AI nothing about changing', () => {
    for (const role of ['region', 'ai'] as const) {
      const parts = partsOf(role);
      expect(parts.filter(({ mayEdit }) => mayEdit)).toEqual([]);
      const told = parts.flatMap(({ intro, steps }) => [intro, ...steps]).map(({ title, body }) => `${title} ${body}`);
      expect(told.filter((text) => /\b(tick|log|import|change it|press it|your own)\b/i.test(text))).toEqual([]);
    }
  });

  it('say everything once', () => {
    for (const role of ROLES) {
      const told = partsOf(role).flatMap(({ intro, steps }) => [intro.body, ...steps.map(({ body }) => body)]);
      expect(new Set(told).size, role).toBe(told.length);
    }
  });
});
