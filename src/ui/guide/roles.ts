import { type Page, stepsOf } from '../tour/steps.ts';

export const ROLES = ['lc', 'mc', 'region', 'ai'] as const;
export type Role = (typeof ROLES)[number];

type Part = { page: Page; mayEdit: boolean; shot: string };
const edits = (page: Page, shot: string): Part => ({ page, shot, mayEdit: true });
const reads = (page: Page, shot: string): Part => ({ page, shot, mayEdit: false });

const BELOW = [
  reads('network', 'read-network'),
  reads('lcs', 'read-lcs'),
  reads('partner', 'read-partner'),
  reads('insights', 'read-insights'),
];
const BUGS = reads('bugs', 'bugs');
const PARTS: Record<Role, Part[]> = {
  lc: [
    edits('network', 'lc-network'),
    edits('partner', 'lc-partner'),
    edits('insights', 'lc-insights'),
    edits('import', 'lc-import'),
    BUGS,
  ],
  mc: [
    edits('network', 'mc-network'),
    edits('partner', 'mc-partner'),
    reads('lcs', 'mc-lcs'),
    reads('network', 'mc-reads-lc'),
    edits('insights', 'mc-insights'),
    edits('import', 'mc-import'),
    BUGS,
  ],
  region: [reads('choose', 'region-choose'), ...BELOW, BUGS],
  ai: [reads('choose', 'ai-choose'), ...BELOW, BUGS],
};

// A Region and AI have no network of their own, and the picture shows more than one MC.
const NOT_SHOWN = ['.own', '.below'];

/** The tour's words by page, each said once. */
export function partsOf(role: Role) {
  const said = new Set<string>();
  return PARTS[role].map((part) => {
    const steps = stepsOf(part.page, part.mayEdit).filter(
      ({ target, body }) => !NOT_SHOWN.includes(target) && !said.has(body),
    );
    for (const { body } of steps) said.add(body);
    const [intro = { title: '', body: '' }, ...rest] = steps;
    return { ...part, intro, steps: rest };
  });
}
