import Papa from 'papaparse';
import { MOST_NOTES, MOST_WHAT, type Programme } from '../../shared/domain.ts';
import { oneOpen, undoDefuse, withNext } from '../../shared/import.ts';
import type { ImportedTalk, NewCommunication } from '../../shared/input.ts';
import { addDays, daysBetween } from '../days.ts';
import { firstName } from '../offices.ts';
import { type Entry, plain } from '../search/find.ts';
import { type Order, orderOf, readDay } from './dates.ts';
import { nameKey, readName } from './names.ts';

export { type Order, orderOf, readDay };

export type Sheet = { headers: string[]; rows: string[][] };

const NAMES = {
  date: ['date', 'day', 'when'],
  partner: ['ir partner', 'partner', 'country', 'mc', 'lc', 'entity', 'office'],
  how: ['how', 'type', 'channel'],
  about: ['about', 'topic', 'subject'],
  for: ['for', 'programme', 'program', 'product'],
  notes: ['notes', 'comments', 'description'],
  next: ['next', 'next step', 'action', 'follow up'],
  due: ['due', 'deadline', 'follow up date', 'follow up day'],
  who: ['who', 'owner', 'responsible', 'follow up person'],
  done: ['done on'],
} as const;
export type Field = keyof typeof NAMES;
export const FIELDS = Object.keys(NAMES) as Field[];

export type Answers = {
  columns: (Field | null)[];
  order: Order;
  /** A name as `nameKey` writes it, and the office that is meant. */
  names: Record<string, number>;
  days: Record<number, string>;
  out: number[];
};
export type Known = { offices: Entry[]; members: { id: number; name: string }[]; me: number; today: string };

type Talk = Omit<NewCommunication, 'followUp'> & {
  next: { what: string; dueOn: string; assigneeId: number; doneOn: string | null } | null;
};
/** What stops a row, with what is offered instead. */
export type Looks = { date?: string[]; partner?: number[]; notes?: [] };
export type Row = { at: number; cells: string[]; out: boolean; looks: Looks; talk: Talk | null };

export function parse(text: string): Sheet {
  const { data, meta } = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: 'greedy' });
  const headers = (meta.fields ?? []).filter(
    (header, i) => header.trim() || data.some((row) => row[meta.fields?.[i] ?? '']),
  );
  return {
    headers,
    // Our own download marks what a spreadsheet would run.
    rows: data.map((row) => headers.map((header) => (row[header] ?? '').trim())).map((row) => row.map(undoDefuse)),
  };
}

export function columnsOf(headers: string[]): (Field | null)[] {
  const taken = new Set<Field>();
  return headers.map((header) => {
    const name = plain(header)
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
    const field = FIELDS.find((each) => !taken.has(each) && NAMES[each].some((known) => known === name));
    if (field) taken.add(field);
    return field ?? null;
  });
}

const typeOf = (text: string): Talk['type'] =>
  /meeting|visit|person|conference/i.test(text)
    ? 'meeting'
    : /call|phone|zoom|skype|video|teams|meet/i.test(text)
      ? 'call'
      : 'message';
const topicOf = (text: string): Talk['topic'] =>
  /\beps?\b|case/i.test(text)
    ? 'ep_case'
    : /deal|contract|agreement|partnership|renew/i.test(text)
      ? 'partnership_deal'
      : 'relationship';

const IS: Record<Programme, RegExp> = {
  gv: /\b[io]?gv\b|volunteer/i,
  gta: /\b[io]?gta?\b|talent/i,
  gte: /\b[io]?gte\b|teacher/i,
};
function programmeOf(text: string): Programme | null {
  const named = (Object.keys(IS) as Programme[]).filter((programme) => IS[programme].test(text));
  return named.length === 1 ? (named[0] ?? null) : null;
}

function memberOf(text: string, { members, me }: Known): number {
  const wanted = plain(text);
  const full = members.filter(({ name }) => plain(name) === wanted);
  const [one, ...others] = full.length > 0 ? full : members.filter(({ name }) => plain(firstName(name)) === wanted);
  return one && others.length === 0 ? one.id : me;
}

export function rowsOf({ rows }: Sheet, { columns, order, names, days, out }: Answers, known: Known): Row[] {
  const read = new Map<string, ReturnType<typeof readName>>();
  const officeOf = (text: string) => {
    const key = nameKey(text);
    const answer = names[key];
    const found = typeof answer === 'number' ? { id: answer } : (read.get(key) ?? readName(text, known.offices));
    read.set(key, found);
    return found;
  };
  return rows.map((cells, at) => {
    const cell = (field: Field) => cells[columns.indexOf(field)] ?? '';
    const { day, offer } = days[at] ? { day: days[at], offer: null } : readDay(cell('date'), order, known.today);
    const office = officeOf(cell('partner'));
    const partnerId = 'id' in office ? office.id : null;
    const notes = cell('notes');
    const what = cell('next').replace(/\s+/g, ' ');
    const looks: Looks = {
      ...(day ? {} : { date: offer ? [offer] : [] }),
      ...('offers' in office ? { partner: office.offers } : {}),
      ...((what ? withNext(notes, what) : notes).length > MOST_NOTES ? { notes: [] } : {}),
    };
    const ready = day && partnerId && !looks.notes;
    return {
      at,
      cells,
      out: out.includes(at),
      looks,
      talk: ready
        ? {
            partnerId,
            type: typeOf(cell('how')),
            topic: topicOf(cell('about')),
            programme: programmeOf(cell('for')),
            occurredOn: day,
            notes,
            next: what
              ? {
                  what,
                  dueOn: anyDay(cell('due'), order) ?? addDays(known.today, 7),
                  assigneeId: memberOf(cell('who'), known),
                  doneOn: anyDay(cell('done'), order),
                }
              : null,
          }
        : null,
    };
  });
}

/** Unlike a conversation, a follow-up may lie in the future. */
const anyDay = (text: string, order: Order) => readDay(text, order, '2999-12-31').day;

const RECENT = 30;

/**
 * No wall of old work: only the latest talk with a partner opens a follow-up, and only a recent one.
 * A sheet that tells what is done, such as our own download, is right about what is open.
 */
export function toImport(rows: Row[], today: string, tellsDone: boolean): ImportedTalk[] {
  const talks = rows.flatMap(({ talk, out }) => (talk && !out ? [talk] : []));
  const latest = new Map<number, Talk>();
  for (const talk of talks) {
    const before = latest.get(talk.partnerId);
    if (!before || talk.occurredOn > before.occurredOn) latest.set(talk.partnerId, talk);
  }
  const read = talks.map((talk) => {
    const { next, ...rest } = talk;
    if (!next) return { ...rest, followUps: [] };
    const recent = latest.get(talk.partnerId) === talk && daysBetween(talk.occurredOn, today) <= RECENT;
    const opens = tellsDone || recent;
    const fits = next.what.length <= MOST_WHAT;
    const what = fits ? next.what : `${next.what.slice(0, MOST_WHAT - 3)}...`;
    return {
      ...rest,
      notes: (next.doneOn || opens) && fits ? rest.notes : withNext(rest.notes, next.what),
      followUps: next.doneOn || opens ? [{ ...next, what }] : [],
    };
  });
  return joined(read);
}

/** Rows that tell the same talk with another follow-up are one talk, as long as one of them is open at most. */
function joined(talks: ImportedTalk[]): ImportedTalk[] {
  const same = new Map<string, ImportedTalk>();
  return talks.filter(({ followUps, ...talk }) => {
    const key = JSON.stringify(talk);
    const first = same.get(key);
    const all = [...(first?.followUps ?? []), ...followUps];
    if (!first?.followUps.length || followUps.length === 0 || !oneOpen(all)) {
      same.set(key, { ...talk, followUps });
      return true;
    }
    first.followUps.push(...followUps);
    return false;
  });
}
