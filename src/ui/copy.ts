import type { Programme, Status } from '../shared/domain.ts';

// Every word people read. `*word*` is the one a headline sets in bold.

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const PROGRAMME: Record<Programme, string> = {
  gv: 'Global Volunteer',
  gta: 'Global Talent',
  gte: 'Global Teacher',
};

export const PROGRAMME_SHORT: Record<Programme, string> = { gv: 'Volunteer', gta: 'Talent', gte: 'Teacher' };

export const STATUS: Record<Status, { name: string; means: string }> = {
  prospect: { name: 'Prospect', means: 'Talking, nothing agreed yet' },
  active: { name: 'Active', means: 'EPs go there, or a deal is on' },
  paused: { name: 'Paused', means: 'Stopped for now' },
  inactive: { name: 'Inactive', means: 'Ended' },
};

export const TYPE = { call: 'Call', meeting: 'Meeting', message: 'Message' } as const;
export const TOPIC = { relationship: 'Relationship', ep_case: 'EP case', partnership_deal: 'Deal' } as const;

export const nav = {
  network: 'Network',
  lcs: 'LCs',
  insights: 'Insights',
  search: 'Search',
  log: 'Log a conversation',
  logShort: 'Log',
  viewOnly: 'View only',
  office: (name: string) => `AIESEC in ${name}`,
  tabTitle: (late: number) => (late > 0 ? `(${late}) AIESEC IR` : 'AIESEC IR'),
};

export const account = {
  import: 'Import a sheet',
  download: 'Download our data',
  notDownloaded: 'Not downloaded. Try again.',
  dark: 'Dark theme',
  light: 'Light theme',
  signOut: 'Sign out',
};

export const signIn = {
  title: 'Every partner, every *promise*.',
  action: 'Sign in with EXPA',
  who: 'For LCPs, LCVPs, MC, Region and AI teams.',
  failed: 'EXPA did not let us in. Try again.',
  expired: 'Signed out after 24 hours. Sign in to go on.',
  privacy: 'Privacy',
  status: 'Is it working?',
};

export const privacy = {
  title: 'What we *keep*',
  lines: [
    'Your name and EXPA ID, so every follow-up has an owner.',
    'The conversations your team writes down. Only your own office and the teams above it can read them.',
    'Monthly EXPA counts per partner, without EP names or contact details.',
    'One cookie that keeps you signed in for 24 hours. No tracking.',
    'Everything is stored with Cloudflare. What you delete is gone from backups after 30 days.',
  ],
};

export const status = {
  title: {
    checking: 'Is it *working*?',
    ok: 'Everything is *working*',
    degraded: 'Something is *not working*',
    down: 'The tool is *down*',
    unreachable: 'The tool does *not answer*',
  },
  unreachable: 'Check your connection. This page asks again every minute.',
  checked: (clock: string) => `Checked at ${clock}, your time. This page asks again every minute.`,
  databases: {
    name: 'Networks and conversations',
    about: 'Opening your network, logging and ticking off.',
    state: { ok: 'Working', down: 'Down' },
  },
  signIn: {
    name: 'EXPA sign-in',
    about: 'The EXPA page you sign in with.',
    state: { ok: 'Working', down: 'Does not answer' },
  },
  officeList: {
    name: 'Nightly office list',
    about: 'Every night EXPA tells us which MCs and LCs exist.',
    state: {
      ok: 'Up to date',
      late: 'Late',
      failed: 'Failed last time',
      none: 'First night to come',
      unknown: 'Not known',
    },
  },
  lastList: (day: string, clock: string) => `Last came in on ${day} at ${clock}.`,
  nights: (n: number) => `Last ${n} nights`,
  outcome: { updated: 'Came in', failed: 'Failed', missed: 'Did not run', waiting: 'Not yet' },
};

export const noAccess = {
  title: 'This tool is for *LCPs, LCVPs* and the teams above them',
  why: (name: string) =>
    `EXPA shows no such position for ${name} today. If you just started, ask your MC to add it in EXPA, then sign in again.`,
  action: 'Use another account',
  notYet: { title: 'Not open to your MC *yet*', why: 'The tool opens one MC after another.' },
  notYours: { title: 'This network is *not yours* to open', why: 'You read your own office and what is below it.' },
};

export const choose = { title: 'Whose *network*?', find: 'Find an MC or LC', none: 'No office with that name' };

export const lcs = {
  with: (office: string, partner: string) => `${office} with ${partner}`,
  lastTalked: 'Last talked',
  more: (n: number) => `${n} more`,
  unused: 'Nobody has signed in yet',
  allLate: (n: number) => `Show all ${n}`,
};

export const followUps = {
  late: (n: number) => (n === 1 ? '1 follow-up is *late*' : `${n} follow-ups are *late*`),
  today: (n: number) => (n === 1 ? '1 follow-up for *today*' : `${n} follow-ups for *today*`),
  later: 'Nothing due *today*',
  none: 'You are all *caught up*',
  quietest: 'Quietest partner:',
  mine: 'Mine',
  team: 'Team',
  markDone: (what: string) => `Mark done: ${what}`,
  done: 'Done.',
  logIt: 'Log what happened',
  undo: 'Undo',
  daysLate: (n: number) => `${plural(n, 'day', 'days')} late`,
  isToday: 'today',
  isTomorrow: 'tomorrow',
  onDay: (day: string) => `on ${day}`,
  failed: 'Not saved. Try again.',
};

export const ago = {
  today: 'today',
  yesterday: 'yesterday',
  days: (n: number) => plural(n, 'day', 'days'),
  months: (n: number) => plural(n, 'month', 'months'),
  ago: (since: string) => `${since} ago`,
};

export const network = {
  map: 'Map',
  list: 'List',
  partners: 'Partners',
  rings: ['This week', 'This month', '3 months', 'Longer'],
  neverTalked: 'No conversation yet',
  columns: { partner: 'Partner', lastTalked: 'Last talked', approved: 'Approved, 12 months' },
  open: {
    none: 'Nothing open',
    soon: 'Follow-up coming up',
    late: (n: number) => `Follow-up ${plural(n, 'day', 'days')} late`,
  },
  noProgramme: 'No programme yet',
  unused: (office: string) => `Nobody from ${office} has *signed in* yet`,
};

export const firstDay = {
  drawing: 'Drawing your *network*',
  progress: (month: number, of: number) => `Month ${month} of ${of} from EXPA. You can start logging now.`,
  ready: 'Your network is *ready*',
  from: (partners: number) => `${plural(partners, 'partner', 'partners')}, drawn from two years of EXPA.`,
  hint: 'Log a conversation and that partner moves closer.',
  empty: 'Start your *network*',
  emptyHint: 'EXPA shows no approved EPs in two years. Log your first conversation.',
  import: 'Import your sheet',
};

export const partner = {
  back: 'Network',
  lastTalked: (ago: string) => `Last talked ${ago}`,
  epsSent: 'EPs sent, last 12 months',
  applied: 'Applied',
  approved: 'Approved',
  realized: 'Realized',
  noStatus: 'Not set',
  earlier: (n: number) => `${n} earlier`,
  next: 'What happened next?',
  first: 'Log the first conversation',
  markDone: 'Mark done',
  reopen: (what: string) => `Open again: ${what}`,
  due: (who: string, day: string) => `${who}, due ${day}`,
  notYet: 'Not a partner yet',
  remove: 'Remove partner',
  removeTitle: (name: string) => `Remove ${name}?`,
  removeWhy: (n: number) =>
    n === 0
      ? 'You cannot undo this.'
      : `${plural(n, 'conversation goes', 'conversations go')} too. You cannot undo this.`,
};

export const log = {
  title: 'Log a conversation',
  editTitle: 'Edit conversation',
  happened: {
    today: 'Happened today',
    yesterday: 'Happened yesterday',
    on: (day: string) => `Happened ${day}`,
    pick: 'Pick a day',
    phone: { today: 'Today', yesterday: 'Yesterday' },
  },
  with: 'With',
  how: 'How',
  about: 'About',
  for: 'For',
  notes: 'Notes',
  notesHint: 'EP IDs, not names.',
  next: 'Next',
  nothing: 'Nothing',
  tomorrow: 'Tomorrow',
  inThreeDays: '3 days',
  inAWeek: '1 week',
  pickDay: 'Pick a day',
  what: 'What needs to happen',
  who: 'Who',
  you: 'You',
  save: 'Save conversation',
  saveChanges: 'Save changes',
  saved: 'Saved.',
  savedNext: (who: string, day: string) => `Saved. ${who} follows up ${day}.`,
  savedNextYou: (day: string) => `Saved. You follow up ${day}.`,
  errors: {
    with: 'Choose a partner.',
    how: 'Choose how you talked.',
    about: 'Choose what it was about.',
    next: 'Choose a day, or Nothing.',
    what: 'Say what needs to happen.',
    failed: 'Not saved. Your text is still here. Try again.',
    offline: 'You are offline. Your text is safe here.',
  },
  leaveTitle: 'Throw this away?',
  leave: 'Throw away',
  stay: 'Keep writing',
  deleteTitle: { call: 'Delete this call?', meeting: 'Delete this meeting?', message: 'Delete this message?' },
  deleteWhy: (followUps: number) =>
    followUps === 0
      ? 'You cannot undo this.'
      : `${followUps === 1 ? 'Its follow-up goes' : 'Its follow-ups go'} too. You cannot undo this.`,
  delete: { call: 'Delete call', meeting: 'Delete meeting', message: 'Delete message' },
  keep: 'Keep it',
};

export const insights = {
  period: { 3: 'Last *3 months*', 6: 'Last *6 months*', 12: 'Last *12 months*', 24: 'Last *24 months*' },
  late: (late: number, open: number) =>
    open === 0 ? '*Nothing* is open' : `*${late} of ${open}* open follow-ups are late`,
  today: 'Today',
  usually: 'Usually done in',
  sameDay: 'Same day',
  lanes: 'Open follow-ups by person',
  person: 'Person',
  due: 'Due',
  nothingDue: 'Nothing open',
  standing: 'Partners by status and programme',
  status: 'Status',
  active: (n: number) => `*${plural(n, 'partner', 'partners')}* ${n === 1 ? 'is' : 'are'} active in a programme`,
  outcomes: (approved: string, realized: string, applied: string) =>
    `*${approved} approved* and ${realized} realized from ${applied} applications`,
  source: (when: string) => `EXPA, ${when}`,
  columns: {
    partner: 'Partner',
    eps: 'EPs sent',
    conversations: 'Conversations',
    approved: '% approved',
    realized: '% realized',
  },
  outcomesTable: 'EPs sent by partner, most approved first',
  talksTable: 'Conversations by partner and month',
  eps: (applied: number, approved: number, realized: number) =>
    `${applied} applied, ${approved} approved, ${realized} realized`,
  drawing: 'EPs from EXPA are *on their way*',
  all: (n: number) => `Show all ${n} partners`,
  byMonth: 'by month',
  talks: (n: number, most: string) => `*${plural(n, 'conversation', 'conversations')}*, most with ${most}`,
  talksWith: (n: number, whom: string) => `*${plural(n, 'conversation', 'conversations')}* with ${whom}`,
  partners: (n: number) => plural(n, 'partner', 'partners'),
  noEps: '*No EPs* in this period',
  noTalks: '*No conversations* in this period',
};

export const importer = {
  title: 'Bring in your *sheet*',
  how: 'Copy the rows in Google Sheets, headers too. You check everything before it is saved.',
  paste: 'Paste here',
  file: 'Choose a CSV file',
  found: (n: number) => `*${n}* ${n === 1 ? 'conversation' : 'conversations'} found`,
  look: (partners: number, rows: number) =>
    `With ${plural(partners, 'partner', 'partners')}.${rows ? ` ${plural(rows, 'row needs', 'rows need')} a look.` : ''}`,
  action: (n: number) => `Import ${plural(n, 'conversation', 'conversations')}`,
  again: 'Paste another sheet',
  skip: 'Leave out',
  rows: (from: number, to: number, of: number) => `Rows ${from} to ${to} of ${of}`,
  done: (n: number) => `${plural(n, 'conversation', 'conversations')} imported.`,
  undo: 'Undo import',
  already: (n: number) => (n === 1 ? '1 is already here.' : `${n} are already here.`),
  dayFirst: { question: 'Which comes first in your dates?', day: 'Day', month: 'Month' },
  nothing: 'No rows in there. Copy the cells, headers too, and paste again.',
  tooMany: 'More than 2,000 rows. Paste it in parts.',
  tooMuch: 'Too much text for one go. Paste it in parts.',
  table: 'Pasted rows. Each column shows where it goes.',
  fields: {
    ...{ date: 'Date', partner: 'Partner', how: 'How', about: 'About', for: 'For', notes: 'Notes' },
    ...{ next: 'Follow-up', due: 'Follow-up day', who: 'Follow-up person', done: 'Done on' },
  },
  unused: 'Not used',
  noHeader: 'No header',
  goes: (header: string) => `${header} goes to`,
  goesTo: (header: string, field: string) => `${header} goes to ${field}. Change`,
  missing: { date: 'Choose the column with the date.', partner: 'Choose the column with the partner.' },
  offer: (what: string) => `${what}?`,
  leaveOut: (row: number) => `Leave out row ${row}`,
  takeBack: (row: number) => `Take row ${row} back`,
  before: 'Rows before',
  after: 'Rows after',
  earlier: 'Imported before',
  size: (day: string, n: number) => `${day}, ${plural(n, 'conversation', 'conversations')}`,
  sure: {
    title: 'Undo this import?',
    why: (n: number) =>
      `${plural(n, 'conversation goes', 'conversations go')}, with the follow-ups. You cannot undo this.`,
  },
  undone: 'Import undone.',
};

export const search = { label: 'Find an MC or LC', none: 'No office with that name', notYet: 'Not a partner yet' };

export const sync = {
  stale: (day: string) => `EXPA numbers are from ${day}. We try again every hour.`,
  at: (day: string, time: string) => `${day} at ${time}`,
  silent: 'EXPA does not answer. We try again every hour.',
};

export const problems = {
  notLoaded: 'Not loaded. Try again in a moment.',
  notFound: { title: 'This page is *not here*', action: 'Go to your network' },
  broken: { title: 'Something *broke* on our side', action: 'Try again' },
};

export const spoken = {
  main: 'Main',
  close: 'Close',
  account: (name: string) => `Account, ${name}`,
  lateCount: (n: number) => `${n} late`,
  programmes: 'Show programmes',
  view: 'View',
  whose: 'Whose follow-ups',
  map: 'Network map',
  key: 'What the strokes mean',
  months: 'Months loaded from EXPA',
  period: 'Period',
  chain: 'Conversations, oldest first',
  chainDown: 'Conversations, newest first',
  list: 'Partners, longest without a conversation first',
  lcs: 'Who works with whom, and when they last talked',
  change: (what: string) => `${what}. Change`,
  column: (from: string, to: string) => `${from} goes to ${to}. Change`,
};
