import { ChevronDown, ChevronLeft, ChevronRight, Undo2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button as AriaButton, ListBox, ListBoxItem, Popover, Select } from 'react-aria-components';
import { Button } from '../aiesec/Button.tsx';
import { importer as words } from '../copy.ts';
import { dayName } from '../days.ts';
import { fullName, type Place } from '../offices.ts';
import { type Answers, FIELDS, type Field, type Row } from './read-sheet.ts';

const PAGE = 10;
const UNUSED = 'unused';
const isField = (key: unknown): key is Field => FIELDS.some((field) => field === key);
/** How much room each column gets. */
const ROOM: Record<Field, number> = {
  ...{ date: 18, partner: 17, how: 11, about: 13, for: 13, notes: 26, next: 15 },
  ...{ due: 14, who: 14, done: 13 },
};
const roomOf = (field: Field | null) => (field ? ROOM[field] : 12);

type Props = {
  headers: string[];
  rows: Row[];
  columns: Answers['columns'];
  names: Map<number, Pick<Place, 'name' | 'country'>>;
  days: Answers['days'];
  today: string;
  onColumn: (column: number, field: Field | null) => void;
  onName: (row: Row, partnerId: number) => void;
  onDay: (row: Row, day: string) => void;
  onOut: (row: Row, out: boolean) => void;
};

/** The pasted rows. Each column shows where it goes, and what needs a look stands out. */
export function Check({ headers, rows, columns, names, days, today, onColumn, onName, onDay, onOut }: Props) {
  const [page, setPage] = useState(0);
  const table = useRef<HTMLTableElement>(null);
  const last = Math.ceil(rows.length / PAGE) - 1;
  const shown = rows.slice(page * PAGE, (page + 1) * PAGE);
  const all = columns.reduce((sum, field) => sum + roomOf(field), 0);
  const open = rows.filter(({ talk, out }) => !talk && !out).length;
  const before = useRef(open);
  // The offer that was pressed is gone, so the next one takes the focus.
  useEffect(() => {
    if (open < before.current && document.activeElement === document.body)
      (table.current?.querySelector<HTMLElement>('[data-ask] button') ?? table.current)?.focus();
    before.current = open;
  }, [open]);

  return (
    <div className="check">
      <div className="check__in">
        <table ref={table} className="sheet ae-body-sm" tabIndex={-1} style={{ minWidth: all * 8 }}>
          <caption className="ae-sr-only">{words.table}</caption>
          <thead>
            <tr>
              {headers.map((header, column) => (
                <th key={header} scope="col" style={{ width: `${(roomOf(columns[column] ?? null) / all) * 100}%` }}>
                  <span className="sheet__head ae-caption muted">{header || words.noHeader}</span>
                  <Goes
                    header={header || words.noHeader}
                    field={columns[column] ?? null}
                    onChange={(field) => onColumn(column, field)}
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => (
              <tr key={row.at} data-out={row.out || undefined}>
                {row.cells.map((cell, column) => (
                  <Cell
                    key={headers[column]}
                    {...{ row, cell, names, days, today, onName, onDay, onOut }}
                    field={columns[column] ?? null}
                    isLast={column === headers.length - 1}
                  />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="check__page ae-body-sm muted">
        {words.rows(page * PAGE + 1, page * PAGE + shown.length, rows.length)}
        {last > 0 && (
          <>
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              aria-label={words.before}
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft size={18} aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              aria-label={words.after}
              disabled={page === last}
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight size={18} aria-hidden />
            </Button>
          </>
        )}
      </p>
    </div>
  );
}

type GoesProps = { header: string; field: Field | null; onChange: (field: Field | null) => void };

function Goes({ header, field, onChange }: GoesProps) {
  const now = field ? words.fields[field] : words.unused;
  return (
    <Select
      aria-label={words.goes(header)}
      value={field ?? UNUSED}
      onChange={(key) => onChange(isField(key) ? key : null)}
    >
      <AriaButton className="maps ae-label" aria-label={words.goesTo(header, now)}>
        <span className={field ? undefined : 'muted'}>{now}</span>
        <ChevronDown size={16} aria-hidden />
      </AriaButton>
      <Popover className="ae-popover" placement="bottom start" offset={4}>
        <ListBox className="ae-listbox">
          {[...FIELDS, UNUSED].map((key) => {
            const name = isField(key) ? words.fields[key] : words.unused;
            return (
              <ListBoxItem key={key} id={key} textValue={name} className="ae-option ae-body">
                {name}
              </ListBoxItem>
            );
          })}
        </ListBox>
      </Popover>
    </Select>
  );
}

type CellProps = Omit<Props, 'headers' | 'rows' | 'columns' | 'onColumn'> & {
  row: Row;
  cell: string;
  field: Field | null;
  isLast: boolean;
};

function Cell({ row, cell, field, isLast, names, days, today, onName, onDay, onOut }: CellProps) {
  const { looks, talk, out, at } = row;
  const place = (id: number) => names.get(id) ?? { name: `${id}`, country: null };
  const offers = () => {
    if (field === 'date') return looks.date?.map((day) => ({ says: dayName(day, today), take: () => onDay(row, day) }));
    if (field === 'notes') return looks.notes;
    if (field !== 'partner') return undefined;
    const twins = new Set(looks.partner?.map((id) => place(id).name)).size < (looks.partner?.length ?? 0);
    return looks.partner?.map((id) => ({
      says: (twins && place(id).country) || place(id).name,
      take: () => onName(row, id),
    }));
  };
  const offered = out ? undefined : offers();
  const understood =
    field === 'partner' && talk
      ? fullName(place(talk.partnerId))
      : field === 'date' && days[at]
        ? dayName(days[at], today)
        : cell;
  return (
    <td data-ask={offered !== undefined || undefined} title={cell || undefined}>
      <span className="sheet__cell">
        <span>{understood}</span>
        {offered?.map(({ says, take }) => (
          <button key={says} type="button" className="link ae-label" onClick={take}>
            {words.offer(says)}
          </button>
        ))}
        {offered?.length === 0 && (
          <button type="button" className="link ae-label" onClick={() => onOut(row, true)}>
            {words.skip}
          </button>
        )}
      </span>
      {isLast && (
        <button
          type="button"
          className="sheet__out"
          aria-label={out ? words.takeBack(at + 1) : words.leaveOut(at + 1)}
          onClick={() => onOut(row, !out)}
        >
          {out ? <Undo2 size={16} aria-hidden /> : <X size={16} aria-hidden />}
        </button>
      )}
    </td>
  );
}
