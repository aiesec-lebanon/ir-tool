import { globSync, readFileSync } from 'node:fs';
import { DrizzleQueryError } from 'drizzle-orm/errors';
import { describe, expect, it, vi } from 'vitest';
import { logError } from '../../src/worker/log.ts';

const ui = globSync('src/ui/**/*.{tsx,ts,css}', { exclude: (path) => String(path).includes('aiesec') });
const read = (file: string) => readFileSync(file, 'utf8');

const LOOK: [string, RegExp][] = [
  ['a colour that is not a token', /#[0-9a-f]{3,8}\b(?![\w-])|\brgba?\(|\bhsla?\(|\boklch\(/i],
  ['a gradient', /gradient\(/],
  ['frosted glass', /backdrop-filter/],
  ['a font that is not a token', /font-family:\s*(?!var\()/],
  ['a bounce', /cubic-bezier\([^)]*-\d|bounce|elastic/],
  ['all caps with wide tracking', /text-transform:\s*uppercase/],
  ['an emoji', /\p{Extended_Pictographic}/u],
];

describe('the look', () => {
  for (const [what, pattern] of LOOK) {
    it(`never uses ${what}`, () => {
      const found = ui.filter((file) => pattern.test(read(file).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')));
      expect(found).toEqual([]);
    });
  }
});

describe('the security policy', () => {
  it('allows no inline code and no other sites', () => {
    const policy = read('public/_headers').match(/Content-Security-Policy: (.*)/)?.[1] ?? '';
    expect(policy).toContain("default-src 'self'");
    expect(policy).not.toMatch(/unsafe-|https?:|\*/);
  });
});

describe('the log', () => {
  const worker = globSync('src/{worker,shared}/**/*.ts').map((file) => file.replaceAll('\\', '/'));

  it('cuts the values out of a database error', () => {
    const written = vi.spyOn(console, 'error').mockImplementation(() => {});
    logError('test', new DrizzleQueryError('insert into communications ...', ['a private note'], new Error('full')));
    expect(JSON.stringify(written.mock.calls)).not.toContain('private');
    written.mockRestore();
  });
  it('is written from one place', () => {
    expect(worker.filter((file) => /console\./.test(read(file)))).toEqual(['src/worker/log.ts']);
  });
  it('gets no values from a query, because none is awaited', () => {
    expect(worker.filter((file) => /await\s+(this\.)?(db|tx)\b/.test(read(file)))).toEqual([]);
  });
});

describe('the words', () => {
  const words = [...read('src/ui/copy.ts').matchAll(/(['`])((?:(?!\1).)+)\1/g)].map((m) => m[2] ?? '');

  it('never shout, apologise or blame', () => {
    const banned = /!|—|\b(please|sorry|oops|successfully|invalid|overdue|error)\b/i;
    expect(words.filter((w) => banned.test(w.replace(/\$\{[^}]*\}/g, '')))).toEqual([]);
  });
  it('stay short: one or two sentences, 26 words at most', () => {
    expect(words.filter((w) => w.split(/\s+/).length > 26)).toEqual([]);
  });
});
