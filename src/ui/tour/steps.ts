import { tour as words } from '../copy.ts';

export const PAGES = ['choose', 'bugs', 'network', 'lcs', 'partner', 'insights', 'import'] as const;
export type Page = (typeof PAGES)[number];

type Text = { title: string; body: string };
/** `for`: only who may change the office, or only who may read it. Without it: both. */
export type Step = Text & { target: string; for?: 'edit' | 'read' };

const LOG = '.bar__end .ae-btn--primary, .tabs .ae-btn--primary';

/** A step whose target is not on the page is left out. */
const TOURS: Record<Page, Step[]> = {
  choose: [
    { target: 'main h1', ...words.choose.intro },
    { target: '.finder--page', ...words.choose.find },
    { target: '.own', ...words.choose.own },
    { target: '.nations', ...words.choose.all },
    { target: '.below', ...words.choose.below },
  ],
  bugs: [
    { target: 'main h1', ...words.bugs.intro },
    { target: '.report', ...words.bugs.report },
    { target: '.reports', ...words.bugs.reports },
  ],
  network: [
    { target: 'main h1', for: 'edit', ...words.network.intro },
    { target: 'main h1', for: 'read', ...words.network.introRead },
    { target: '.dues', for: 'edit', ...words.network.followUps },
    { target: '.dues', for: 'read', ...words.network.followUpsRead },
    { target: '.map__flow', ...words.network.map },
    { target: '.map .key', ...words.network.rings },
    { target: '.partners, .picture h2 + ul', ...words.network.partners },
    { target: LOG, for: 'edit', ...words.network.log },
    { target: '.bar [aria-keyshortcuts]', ...words.network.search },
    { target: '.account', for: 'edit', ...words.network.account },
  ],
  lcs: [
    { target: 'main h1', ...words.lcs.intro },
    { target: '.dues', ...words.lcs.late },
    { target: '.unrolled, .strips', ...words.lcs.rows },
  ],
  partner: [
    { target: '.who, main h1', ...words.partner.intro },
    { target: '.words > .rows, .picture > .rows', for: 'edit', ...words.partner.stands },
    { target: '.words > .rows, .picture > .rows', for: 'read', ...words.partner.standsRead },
    { target: '.funnel', ...words.partner.eps },
    { target: '.chain, .chain-down', for: 'edit', ...words.partner.chain },
    { target: '.chain, .chain-down', for: 'read', ...words.partner.chainRead },
    { target: '.step--add .step__bead, .tabs .ae-btn--primary', for: 'edit', ...words.partner.next },
  ],
  insights: [
    { target: 'main h1', ...words.insights.intro },
    { target: '.lanes', ...words.insights.late },
    { target: '.standing', ...words.insights.standing },
    { target: '.outcomes', ...words.insights.outcomes },
    { target: '.talks', ...words.insights.talks },
  ],
  import: [
    { target: 'main h1', for: 'edit', ...words.import.intro },
    { target: '.paste', for: 'edit', ...words.import.paste },
    { target: '.sheet thead', for: 'edit', ...words.import.columns },
    { target: '.sheet tbody', for: 'edit', ...words.import.rows },
    { target: '.import__go', for: 'edit', ...words.import.save },
    { target: '.earlier', for: 'edit', ...words.import.earlier },
  ],
};

export const AGAIN: Step = { target: '.tour-again', ...words.again };

export const stepsOf = (page: Page, mayEdit: boolean) =>
  TOURS[page].filter((step) => !step.for || step.for === (mayEdit ? 'edit' : 'read'));
