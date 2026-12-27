import { describe, expect, it } from 'vitest';
import { canPartner } from '../../src/shared/access.ts';
import type { Answers, Known } from '../../src/ui/import/read-sheet.ts';
import { columnsOf, orderOf, parse, readDay, rowsOf, toImport } from '../../src/ui/import/read-sheet.ts';
import { networkOf } from '../../src/ui/offices.ts';
import { entries } from '../../src/ui/search/find.ts';
import { lc, mc, OFFICES } from '../fake-expa/world.ts';

const TODAY = '2027-01-11';
const LEBANON = mc('Lebanon');
const [CHILE_LC, SPAIN_LC] = [lc('Santiago'), 9002];
const offices = networkOf(
  [
    ...OFFICES,
    { id: 9001, name: 'Cairo', type: 'lc' as const, parentId: mc('Greece') },
    { id: SPAIN_LC, name: 'Santiago', type: 'lc' as const, parentId: mc('Spain') },
  ].map((office) => ({ ...office, open: true })),
);
const known = (partners: number[] = []): Known => ({
  offices: entries(offices, offices.all, (id) => canPartner(LEBANON, id, offices.all), partners),
  members: [
    { id: 1, name: 'Lina Haddad' },
    { id: 2, name: 'Omar Khoury' },
    { id: 3, name: 'Omar Aziz' },
  ],
  me: 1,
  today: TODAY,
});
const read = (text: string, answers: Partial<Answers> = {}, partners?: number[]) => {
  const sheet = parse(text);
  const columns = answers.columns ?? columnsOf(sheet.headers);
  return rowsOf(sheet, { names: {}, days: {}, out: [], order: 'day', ...answers, columns }, known(partners));
};
const imported = (text: string, answers?: Partial<Answers>) =>
  toImport(read(text, answers), TODAY, columnsOf(parse(text).headers).includes('done'));
const partnerOf = (name: string, partners?: number[]) => read(`Date,Partner\n1/1/2027,"${name}"`, {}, partners)[0];

describe('cells', () => {
  it('are read from a paste and from a file, with quotes, line breaks and empty rows', () => {
    const paste = 'Date\tCountry\tComments\n1/1/2027\tEgypt\t"Two lines,\nsaid ""yes"""\n\t \t\n2/1/2027\tIndia\tFine';
    expect(parse(paste)).toEqual({
      headers: ['Date', 'Country', 'Comments'],
      rows: [
        ['1/1/2027', 'Egypt', 'Two lines,\nsaid "yes"'],
        ['2/1/2027', 'India', 'Fine'],
      ],
    });
    expect(parse('Date;Partner;Notes\r\n1/1/2027;Egypt;a, b\r\n').rows).toEqual([['1/1/2027', 'Egypt', 'a, b']]);
    expect(parse('  \n ')).toEqual({ headers: [], rows: [] });
  });

  it('stay under their header when the first column has none', () => {
    const { headers, rows } = parse('\tDate\tPartner\n1\t1/1/2027\tEgypt\n\t2/1/2027\tIndia');
    expect([headers, rows]).toEqual([
      ['', 'Date', 'Partner'],
      [
        ['1', '1/1/2027', 'Egypt'],
        ['', '2/1/2027', 'India'],
      ],
    ]);
    expect(parse('\tDate\n\t1/1/2027').headers).toEqual(['Date']);
  });

  it('lose the mark that keeps a spreadsheet from running them', () => {
    expect(parse("Date,Notes\n1/1/2027,'=1+1\n1/1/2027,'s avonds").rows.map(([, notes]) => notes)).toEqual([
      '=1+1',
      "'s avonds",
    ]);
  });
});

describe('columns', () => {
  it('find their place by many names, each place once', () => {
    expect(columnsOf(['WHEN', ' Country ', 'Channel', 'Subject', 'Programme', 'Comments', 'Next step'])).toEqual([
      ...['date', 'partner', 'how', 'about', 'for', 'notes'],
      'next',
    ]);
    expect(columnsOf(['Date', 'Day', 'Mood', 'Deadline', 'Owner'])).toEqual(['date', null, null, 'due', 'who']);
  });

  it('know those of our own download', () => {
    const ours = 'Date,IR partner,How,About,For,Notes,By,Follow-up,Follow-up day,Follow-up person,Done on'.split(',');
    expect(columnsOf(ours)).toEqual([
      ...['date', 'partner', 'how', 'about', 'for', 'notes', null, 'next', 'due', 'who'],
      'done',
    ]);
  });
});

describe('dates', () => {
  const day = (text: string, order: 'day' | 'month' = 'day') => readDay(text, order, TODAY).day;

  it('are settled by any number above 12, or asked for', () => {
    expect(orderOf(['1/2/2026', '25/2/2026'])).toBe('day');
    expect(orderOf(['1/2/2026', '2/25/2026'])).toBe('month');
    expect(orderOf(['1/2/2026', '3/4/2026'])).toBeNull();
    expect(orderOf(['25/2/2026', '2/25/2026', '1/2/2026'])).toBeNull();
    expect(orderOf(['2026-02-01', '5/5/2026', '4 Mar 2026', ''])).toBe('day');
  });

  it('are read in each order and form', () => {
    expect([day('12/11/2026'), day('12/11/2026', 'month')]).toEqual(['2026-11-12', '2026-12-11']);
    expect([day('25/11/26', 'month'), day('11.25.2026')]).toEqual(['2026-11-25', '2026-11-25']);
    const same = ['2026-11-02', '2026-11-02 14:30', '2/11/2026 14:30:00', '02-11-2026', '2 Nov 2026'];
    const words = ['2-Nov-26', 'Nov 2, 2026', 'Monday, 2nd of November 2026', '2026/11/2'];
    expect([...same, ...words].map((text) => day(text))).toEqual(Array(9).fill('2026-11-02'));
  });

  it('that cannot be come with the closest one', () => {
    expect(readDay('31/11/2026', 'day', TODAY)).toEqual({ day: null, offer: '2026-11-30' });
    expect(readDay('30 February 2026', 'day', TODAY)).toEqual({ day: null, offer: '2026-02-28' });
    expect(readDay('5 March', 'day', TODAY)).toEqual({ day: null, offer: '2026-03-05' });
    expect(readDay('5/1', 'day', TODAY)).toEqual({ day: null, offer: '2027-01-05' });
    expect(['', 'last week', '45/45/2026', '1/1/1926'].map((text) => readDay(text, 'day', TODAY))).toEqual(
      Array(4).fill({ day: null, offer: null }),
    );
  });

  it('in the future need a look, today does not', () => {
    expect(readDay('12/01/2027', 'day', TODAY)).toEqual({ day: null, offer: null });
    expect(day('11/01/2027')).toBe(TODAY);
  });
});

describe('partners', () => {
  it('are found by name, by city and country, and with or without accents', () => {
    const found = ['Egypt', ' egypt ', 'AIESEC in Egypt', 'Alexandria', 'Cairo, Egypt', 'Cairo (Egypt)', 'Sao Paulo'];
    expect(found.map((name) => partnerOf(name)?.talk?.partnerId)).toEqual([
      ...[mc('Egypt'), mc('Egypt'), mc('Egypt'), lc('Alexandria'), lc('Cairo'), lc('Cairo')],
      lc('São Paulo'),
    ]);
  });

  it('that are nearly right come with an offer, and wait for it', () => {
    const row = partnerOf('Brasil');
    expect(row).toMatchObject({ talk: null, looks: { partner: [mc('Brazil')] } });
    expect(partnerOf('Phillipines')?.looks.partner).toEqual([mc('Philippines')]);
    expect(partnerOf('Ho Chi Minh')?.looks.partner?.[0]).toBe(lc('Ho Chi Minh City'));
    expect(partnerOf('Atlantis')?.looks.partner).toEqual([]);
    expect(partnerOf('')?.looks.partner).toEqual([]);
  });

  it('with one name for two offices need a look, the partner first', () => {
    expect(partnerOf('Santiago')?.looks.partner).toHaveLength(2);
    expect(partnerOf('Santiago', [SPAIN_LC])?.looks.partner).toEqual([SPAIN_LC, CHILE_LC]);
    expect(partnerOf('Santiago, Spain')?.talk?.partnerId).toBe(SPAIN_LC);
  });

  it('are never an office of the same MC', () => {
    expect([partnerOf('Beirut')?.talk, partnerOf('Lebanon')?.talk]).toEqual([null, null]);
  });
});

describe('a row', () => {
  const HEAD = 'Date,Partner,How,About,For,Notes,Next step,Due,Who,Done on\n';

  it('takes words people use, and what is missing has a default', () => {
    const rows = imported(
      `${HEAD}10/1/2027,Egypt,WhatsApp,EP,oGV,Hi,,,,\n9/1/2027,Egypt,Zoom call,Contract,GTa,,,,,\n8/1/2027,Egypt,Visit,,"GV, GTe",,,,,\n7/1/2027,Egypt,,Other,Global Teacher,,,,,`,
    );
    expect(rows.map(({ type, topic, programme }) => [type, topic, programme])).toEqual([
      ['message', 'ep_case', 'gv'],
      ['call', 'partnership_deal', 'gta'],
      ['meeting', 'relationship', null],
      ['message', 'relationship', 'gte'],
    ]);
    expect(rows[0]).toEqual({
      ...{ partnerId: mc('Egypt'), type: 'message', topic: 'ep_case', programme: 'gv' },
      ...{ occurredOn: '2027-01-10', notes: 'Hi', followUps: [] },
    });
  });

  it('opens a follow-up only when it is the latest with its partner, and recent', () => {
    const [old, latest, stale, both] = imported(
      `${HEAD.replace(',Done on', '')}1/1/2027,Egypt,,,,Met,Send draft,,\n5/1/2027,Egypt,,,,,Call back,20/1/2027,Omar Khoury\n1/11/2026,India,,,,,Ask for dates!,,\n4/1/2027,Kenya,,,,,Write,soon,Omar`,
    );
    expect(old).toMatchObject({ notes: 'Met\nNext: Send draft.', followUps: [] });
    expect(latest?.followUps).toEqual([{ what: 'Call back', dueOn: '2027-01-20', assigneeId: 2, doneOn: null }]);
    expect(stale).toMatchObject({ notes: 'Next: Ask for dates!', followUps: [] });
    expect(both?.followUps).toEqual([{ what: 'Write', dueOn: '2027-01-18', assigneeId: 1, doneOn: null }]);
  });

  it('keeps finished work finished', () => {
    const [row] = imported(`${HEAD}1/6/2026,Egypt,,,,Met,Send draft,5/6/2026,Omar Khoury,4/6/2026`);
    expect(row).toMatchObject({
      notes: 'Met',
      followUps: [{ what: 'Send draft', dueOn: '2026-06-05', assigneeId: 2, doneOn: '2026-06-04' }],
    });
  });

  it('opens what a sheet with "Done on" leaves open, and joins the follow-ups of one talk', () => {
    const rows = imported(
      `${HEAD}1/6/2026,Egypt,,,,Met,Ask,5/6/2026,,4/6/2026\n1/6/2026,Egypt,,,,Met,Send draft,5/6/2026,,\n1/6/2026,Egypt,,,,Met,Call,5/6/2026,,\n1/6/2026,Egypt,,,,Other,Ask,5/6/2026,,4/6/2026`,
    );
    expect(rows.map(({ notes, followUps }) => [notes, ...followUps.map(({ what }) => what)])).toEqual([
      ['Met', 'Ask', 'Send draft'],
      ['Met', 'Call'],
      ['Other', 'Ask'],
    ]);
  });

  it('puts a next step that is too long into the notes as well', () => {
    const long = 'Ask them '.repeat(20).trim();
    const [row] = imported(`${HEAD}10/1/2027,Egypt,,,,Met,${long},,,`);
    expect(row?.followUps[0]?.what).toHaveLength(80);
    expect(row?.notes).toBe(`Met\nNext: ${long}.`);
  });

  it('with more text than fits needs a look', () => {
    const [row] = read(`${HEAD}10/1/2027,Egypt,,,,${'a'.repeat(4001)},,,,`);
    expect(row).toMatchObject({ talk: null, looks: { notes: [] } });
    const [withNext] = read(`${HEAD}10/1/2027,Egypt,,,,${'a'.repeat(3995)},Send draft,,,`);
    expect(withNext?.looks).toEqual({ notes: [] });
  });
});

describe('answers', () => {
  const sheet = 'Date,Partner\n1/1/2027,Brasil\n2/1/2027,brasil\n31/11/2026,India\n3/1/2027,Atlantis';
  const waiting = (answers?: Partial<Answers>) => read(sheet, answers).map(({ talk }) => talk === null);

  it('settle a name everywhere, a day once, and leave rows out', () => {
    expect(waiting()).toEqual([true, true, true, true]);
    expect(waiting({ names: { brasil: mc('Brazil') } })).toEqual([false, false, true, true]);
    const days = { 2: '2026-11-30' };
    expect(waiting({ names: { brasil: mc('Brazil') }, days })).toEqual([false, false, false, true]);
    expect(imported(sheet, { names: { brasil: mc('Brazil') }, days, out: [0, 3] })).toHaveLength(2);
  });

  it('are only what somebody pressed', () => {
    expect(read('Date,Partner\n1/1/2027,constructor')[0]?.looks.partner).toEqual([]);
  });

  it('can move a column', () => {
    const [row] = read('Date,Mood\n1/1/2027,Egypt', { columns: ['date', 'partner'] });
    expect(row?.talk?.partnerId).toBe(mc('Egypt'));
  });
});
