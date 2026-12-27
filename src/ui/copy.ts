import type { BugStatus, Programme, Status } from '../shared/domain.ts';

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
  skip: 'Skip to the page',
  tabTitle: (page = '', late = 0) => `${late > 0 ? `(${late}) ` : ''}${page && `${page}, `}AIESEC IR`,
};

export const account = {
  import: 'Import a sheet',
  download: 'Download our data',
  notDownloaded: 'Not downloaded. Try again.',
  dark: 'Dark theme',
  light: 'Light theme',
  report: 'Report a bug',
  bugs: (fresh: number) => (fresh > 0 ? `Bug reports, ${fresh} new` : 'Bug reports'),
  signOut: 'Sign out',
};

/** Who has not been here for two years. */
export const formerMember = 'Former member';

export const brand = { tool: 'IR Tool', aiesec: 'AIESEC' };

export const signIn = {
  title: 'Every IR partner, every *promise*.',
  action: 'Sign in with AIESEC',
  who: 'For LCPs, LCVPs, MC, Region and AI teams.',
  failed: 'AIESEC did not let us in. Try again.',
  expired: 'Signed out after 24 hours. Sign in to go on.',
  how: 'How it works',
  status: 'Is it working?',
  privacy: 'Privacy',
};

export const privacy = {
  title: 'What we *keep*',
  lines: [
    'Your name and EXPA ID, so every follow-up has an owner. Your name goes two years after your last visit.',
    'The conversations your team writes down. Only your own office and the teams above it can read them.',
    'Monthly EXPA counts per IR partner, without EP names or contact details.',
    'The bug reports you send, for a year. Only the MC that runs this tool reads them.',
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
    name: 'AIESEC sign-in',
    about: 'The AIESEC page you sign in with.',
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
  days: (n: number) => `Last ${n} days`,
  outcome: {
    ok: 'Worked',
    part: 'Down for a while',
    down: 'Did not work',
    missed: 'Did not run',
    waiting: 'Not yet',
  },
  downFor: (minutes: number) =>
    `Down for about ${minutes < 60 ? `${minutes} minutes` : plural(Math.round(minutes / 60), 'hour', 'hours')}`,
};

export const noAccess = {
  title: 'This tool is for *LCPs, LCVPs* and the teams above them',
  why: (name: string) =>
    `EXPA shows no such position for ${name} today. If you just started, ask your MC to add it in EXPA, then sign in again.`,
  action: 'Use another account',
  notYet: { title: 'Not open to your MC *yet*', why: 'The tool opens one MC after another.' },
  notYours: { title: 'This network is *not yours* to open', why: 'You read your own office and what is below it.' },
};

export const choose = {
  title: 'Whose *network*?',
  find: 'Find an MC or LC',
  none: 'No office with that name',
  own: 'Yours',
  below: (mc: string) => `AIESEC in ${mc} and its LCs`,
  columns: { office: 'Office', partners: 'IR partners', late: 'Late', lastTalked: 'Last talked' },
};

export const bugs = {
  title: 'Report a *bug*',
  what: 'What went wrong',
  whatHint: 'What you did, what you expected, and what happened instead.',
  whatMissing: 'Say what went wrong.',
  addPicture: 'Add a picture',
  withoutPicture: 'Take the picture out',
  noPicture: 'That is not a picture we can open.',
  send: 'Send report',
  goes: 'The MCP, the MCVP oGX and the IM team of the MC that runs this tool read it, with your name, page and browser.',
  sent: 'Sent. Its status stands on this page.',
  notSent: 'Not sent. Try again.',
  enough: 'Five reports a day is the most. Try again tomorrow.',
  yours: 'Your reports',
  when: (ago: string) => `Sent ${ago}`,
  all: (open: number) => (open > 0 ? `${plural(open, 'open report', 'open reports')}` : 'No open reports'),
  closed: 'Closed',
  picture: (name: string) => `Picture from ${name}`,
  statusOf: 'Status',
  status: { new: 'New', looking: 'In work', fixed: 'Fixed', wont_fix: 'Not fixing' } satisfies Record<
    BugStatus,
    string
  >,
  examples: [
    { what: 'The map stays white after I tick a follow-up.', status: 'looking' },
    { what: 'My sheet does not import on my phone.', status: 'fixed' },
  ] satisfies { what: string; status: BugStatus }[],
};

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
  quietest: 'Quietest IR partner:',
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
  partners: 'IR partners',
  rings: ['This week', 'This month', '3 months', 'Longer'],
  neverTalked: 'No conversation yet',
  notYet: 'Not yet',
  columns: { partner: 'IR partner', lastTalked: 'Last talked', approved: 'Approved, 12 months' },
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
  from: (partners: number) => `${plural(partners, 'IR partner', 'IR partners')}, drawn from two years of EXPA.`,
  hint: 'Log a conversation and that IR partner moves closer.',
  empty: 'Start your *network*',
  emptyHint: 'EXPA shows no approved EPs in two years. Log your first conversation.',
  import: 'Import your sheet',
};

/** Stands where there is nothing real yet. */
export const example = {
  says: 'An example, until there is a real one',
  places: {
    ...{
      lc: 'An LC',
      egypt: 'Egypt',
      india: 'India',
      brazil: 'Brazil',
      poland: 'Poland',
      kenya: 'Kenya',
      italy: 'Italy',
    },
  },
  people: { lina: 'Lina Haddad', omar: 'Omar Khoury' },
  whats: {
    draft: 'Send the draft agreement',
    dates: 'Ask for the exam dates',
    goal: 'Agree on a goal for summer',
    call: 'Set a first call',
  },
  notes: {
    first: 'New team there. They would like to work with us again.',
    goal: 'They can take ten EPs in summer. We look for a date to sign.',
  },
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
  notYet: 'Not an IR partner yet',
  remove: 'Remove IR partner',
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
    with: 'Choose an IR partner.',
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
  standing: 'IR partners by status and programme',
  status: 'Status',
  active: (n: number) => `*${plural(n, 'IR partner', 'IR partners')}* ${n === 1 ? 'is' : 'are'} active in a programme`,
  outcomes: (approved: string, realized: string, applied: string) =>
    `*${approved} approved* and ${realized} realized from ${applied} applications`,
  source: (when: string) => `EXPA, ${when}`,
  columns: {
    partner: 'IR partner',
    eps: 'EPs sent',
    conversations: 'Conversations',
    approved: '% approved',
    realized: '% realized',
  },
  outcomesTable: 'EPs sent by IR partner, most approved first',
  talksTable: 'Conversations by IR partner and month',
  eps: (applied: number, approved: number, realized: number) =>
    `${applied} applied, ${approved} approved, ${realized} realized`,
  drawing: 'EPs from EXPA are *on their way*',
  all: (n: number) => `Show all ${n} IR partners`,
  byMonth: 'by month',
  talks: (n: number, most: string) => `*${plural(n, 'conversation', 'conversations')}*, most with ${most}`,
  talksWith: (n: number, whom: string) => `*${plural(n, 'conversation', 'conversations')}* with ${whom}`,
  partners: (n: number) => plural(n, 'IR partner', 'IR partners'),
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
    `With ${plural(partners, 'IR partner', 'IR partners')}.${rows ? ` ${plural(rows, 'row needs', 'rows need')} a look.` : ''}`,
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
    ...{ date: 'Date', partner: 'IR partner', how: 'How', about: 'About', for: 'For', notes: 'Notes' },
    ...{ next: 'Follow-up', due: 'Follow-up day', who: 'Follow-up person', done: 'Done on' },
  },
  unused: 'Not used',
  noHeader: 'No header',
  goes: (header: string) => `${header} goes to`,
  goesTo: (header: string, field: string) => `${header} goes to ${field}. Change`,
  missing: { date: 'Choose the column with the date.', partner: 'Choose the column with the IR partner.' },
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

export const search = { label: 'Find an MC or LC', none: 'No office with that name', notYet: 'Not an IR partner yet' };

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

export const tour = {
  open: 'Tour this page',
  count: (n: number, of: number) => `${n} of ${of}`,
  skip: 'Skip tour',
  back: 'Back',
  next: 'Next',
  done: 'Done',
  again: { title: 'See it again', body: 'Every page has its own tour. Open it here whenever you need it.' },
  choose: {
    intro: { title: 'Pick an office', body: 'You can read more than one network. Say whose you want to see.' },
    find: { title: 'Find it by name', body: 'Two letters are enough. An LC is also found by its country.' },
    own: { title: 'Your own offices', body: 'Those you hold a position in stand on top.' },
    all: { title: 'Every MC you may read', body: 'By Region. The LCs of an MC are one press further.' },
    below: {
      title: 'The MC and its LCs',
      body: 'How many IR partners each has, what is late, and when somebody last talked. Press one to open it.',
    },
  },
  bugs: {
    intro: { title: 'Something broken?', body: 'Say it here. It goes to the people who can fix it.' },
    report: { title: 'Your report', body: 'A picture helps. Add a file, or paste one into the text.' },
    reports: { title: 'What became of it', body: 'Every report stands here with its status, the open ones first.' },
  },
  network: {
    intro: {
      title: 'Your network',
      body: 'What you promised to IR partners abroad. The headline says what needs you first.',
    },
    introRead: {
      title: 'Their network',
      body: 'What this office promised to IR partners abroad. You can read all of it.',
    },
    followUps: {
      title: 'Follow-ups',
      body: 'Each has a day and a person, the longest late first. Tick it when it is done, then log what happened.',
    },
    followUpsRead: {
      title: 'Follow-ups',
      body: 'Each has a day and a person, the longest late first. Open one to see the conversation behind it.',
    },
    map: {
      title: 'The map',
      body: 'The closer to the middle, the more recent the last talk. A line is an open follow-up, a thick black one is late.',
    },
    rings: {
      title: 'The ring around an IR partner',
      body: 'One colour per programme. The stroke says how it stands: agreed, still talking, stopped for now, or ended.',
    },
    partners: {
      title: 'IR partners as a list',
      body: 'Late ones first, then the quietest. Open one to see everything about it.',
    },
    log: {
      title: 'Log a conversation',
      body: 'Write what was said and what comes next. The IR partner moves closer to the middle.',
    },
    search: { title: 'Search', body: 'Finds every MC and LC abroad, IR partner or not, from any page.' },
    account: {
      title: 'Your sheet and your data',
      body: 'Import the sheet you keep today, or download everything as a file.',
    },
  },
  lcs: {
    intro: { title: 'All LCs on one page', body: 'Which of them needs a hand, and who works with whom.' },
    late: {
      title: 'Late, in any office',
      body: 'The longest late first. Open one to read the conversation behind it.',
    },
    rows: {
      title: 'One row per office',
      body: 'Left are IR partners it talked to this week, right those it has not talked to for longer. Open an office by its name.',
    },
  },
  partner: {
    intro: { title: 'One IR partner', body: 'How it stands, the EPs sent there, and every conversation.' },
    stands: {
      title: 'How it stands',
      body: 'One status per programme. Press it to change it when something is agreed or ends.',
    },
    standsRead: { title: 'How it stands', body: 'One status per programme, set by the office itself.' },
    eps: { title: 'EPs sent', body: 'Counted by EXPA over the last 12 months, new every night.' },
    chain: {
      title: 'The chain',
      body: 'Every conversation and the follow-up it led to. Open one to read it, or to change it.',
    },
    chainRead: {
      title: 'The chain',
      body: 'Every conversation and the follow-up it led to. Open one to read it in full.',
    },
    next: { title: 'What happened next?', body: 'Adds the next conversation with this IR partner.' },
  },
  insights: {
    intro: {
      title: 'Is it paying off?',
      body: 'Four answers from the conversations and EXPA. Choose how many months they look back.',
    },
    late: {
      title: 'Who has what open',
      body: 'One line per person. Left of Today is late. The right side says how fast they usually finish.',
    },
    standing: { title: 'How IR partners stand', body: 'One ring per IR partner, by status and programme.' },
    outcomes: {
      title: 'EPs sent',
      body: 'Applied, approved and realized per IR partner. Press one for its months.',
    },
    talks: {
      title: 'Conversations',
      body: 'A dot per IR partner and month. The bigger the dot, the more conversations.',
    },
  },
  import: {
    intro: {
      title: 'Leave your sheet',
      body: 'Bring in what you kept in a sheet. Nothing is saved before you say so.',
    },
    paste: {
      title: 'Paste or choose',
      body: 'Copy the cells with their headers and paste them here, or choose a CSV file.',
    },
    columns: {
      title: 'Where each column goes',
      body: 'We guess from the header. Choose another field if a guess is wrong.',
    },
    rows: {
      title: 'Check the rows',
      body: 'Yellow cells need a look and stand first. Press what is offered, or leave the row out.',
    },
    save: { title: 'Import', body: 'Saves all rows at once. A row that is here already is not saved twice.' },
    earlier: { title: 'Earlier imports', body: 'Take a whole import back, with the IR partners only it added.' },
  },
};

export const guide = {
  title: 'How it *works*',
  idea: 'Log what was said with an IR partner abroad, and who does what by when. It stays in sight until it is done.',
  roles: {
    lc: {
      name: 'LC',
      title: 'For an *LC*',
      about: 'LCPs and LCVPs keep the network of their LC. Their MC, their Region and AI can read it.',
    },
    mc: { name: 'MC', title: 'For an *MC*', about: 'The MC team keeps its own network, and reads those of its LCs.' },
    region: {
      name: 'Region',
      title: 'For a *Region*',
      about: 'A Region team reads the network of every MC and LC in its Region.',
    },
    ai: { name: 'AI', title: 'For *AI*', about: 'The AI team reads the network of every MC and LC.' },
  },
  pdf: 'PDF',
  pdfOf: (name: string) => `${name} guide as a PDF`,
  download: 'Download as PDF',
  others: 'Other guides',
  picture: (title: string) => `${title}, with invented data`,
  invented: 'The people and numbers in the pictures are invented.',
};

export const spoken = {
  main: 'Main',
  close: 'Close',
  account: (name: string) => `Account, ${name}`,
  accountWithBugs: (name: string, n: number) => `Account, ${name}, ${plural(n, 'new bug report', 'new bug reports')}`,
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
  list: 'IR partners, longest without a conversation first',
  lcs: 'Who works with whom, and when they last talked',
  change: (what: string) => `${what}. Change`,
  column: (from: string, to: string) => `${from} goes to ${to}. Change`,
};
