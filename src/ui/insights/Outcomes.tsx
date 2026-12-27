import { ChevronDown } from 'lucide-react';
import { Fragment, useState } from 'react';
import { type Counts, STAGES } from '../../shared/exchange.ts';
import { partner, insights as words } from '../copy.ts';
import { monthName, monthShort } from '../days.ts';
import { usePhone } from '../frame/media.ts';
import { type Outcome, percent } from './numbers.ts';
import { More, Who } from './Rows.tsx';

const TALLEST = 82;
const share = (part: number | null) => part !== null && `${part}%`;
// An approval can belong to an application from before the period, so applied is not always the most.
const mostOf = (all: Counts[]) => Math.max(1, ...all.flatMap((counts) => STAGES.map((stage) => counts[stage])));
const says = ({ applied, approved, realized }: Counts) => words.eps(applied, approved, realized);

/** One bar per partner: applied, inside it approved, inside that realized. */
export function Outcomes({ rows, few }: { rows: Outcome[]; few: number }) {
  const [all, setAll] = useState(false);
  const [opened, setOpened] = useState<number | null>(null);
  const phone = usePhone();
  const most = mostOf(rows);
  const legend = (
    <span className="legend ae-label">
      {STAGES.map((stage) => (
        <span key={stage}>
          <i data-stage={stage} />
          {partner[stage]}
        </span>
      ))}
    </span>
  );
  return (
    <>
      {phone && legend}
      <table className="chart outcomes ae-body" data-lcs={rows.some(({ country }) => country) || undefined}>
        <caption className="ae-sr-only">{words.outcomesTable}</caption>
        <thead className={phone ? 'ae-caption' : 'ae-label'}>
          <tr>
            <th scope="col">{words.columns.partner}</th>
            {!phone && (
              <th scope="col" className="end">
                {words.columns.conversations}
              </th>
            )}
            <th scope="col">{phone ? <span className="ae-sr-only">{words.columns.eps}</span> : legend}</th>
            <th scope="col" className="end">
              {words.columns.approved}
            </th>
            <th scope="col" className="end">
              {words.columns.realized}
            </th>
          </tr>
        </thead>
        <tbody>
          {(all ? rows : rows.slice(0, few)).map((row, index) => (
            <Fragment key={row.id}>
              <tr>
                <th scope="row">
                  <button
                    type="button"
                    id={`outcome-${index}`}
                    className="opens"
                    aria-expanded={opened === row.id}
                    onClick={() => setOpened(opened === row.id ? null : row.id)}
                  >
                    <Who {...row} />
                    <ChevronDown size={16} aria-hidden />
                  </button>
                </th>
                {!phone && <td className="end num">{row.conversations}</td>}
                <td>
                  <span className="nest" role="img" aria-label={says(row)}>
                    {STAGES.map((stage) => (
                      <i key={stage} data-stage={stage} style={{ width: `${(row[stage] / most) * 100}%` }} />
                    ))}
                  </span>
                </td>
                <td className="end num">{share(percent(row.approved, row.applied))}</td>
                <td className="end num">{share(percent(row.realized, row.approved))}</td>
              </tr>
              {opened === row.id && (
                <tr>
                  <td colSpan={phone ? 4 : 5}>
                    <ByMonth {...row} />
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
      <More all={all} few={few} count={rows.length} then={`outcome-${few}`} onAll={() => setAll(true)} />
    </>
  );
}

function ByMonth({ name, months }: Outcome) {
  const most = mostOf(months);
  return (
    <table className="months ae-caption muted">
      <caption className="ae-sr-only">
        {name}, {words.byMonth}
      </caption>
      <tbody>
        <tr>
          {months.map((counts) => (
            <td key={counts.month}>
              <span role="img" aria-label={says(counts)}>
                {STAGES.map((stage) => (
                  <i key={stage} data-stage={stage} style={{ height: (counts[stage] / most) * TALLEST }} />
                ))}
              </span>
            </td>
          ))}
        </tr>
      </tbody>
      <tfoot>
        <tr>
          {months.map(({ month }) => (
            <th key={month} scope="col">
              <abbr title={monthName(month)}>{monthShort(month)}</abbr>
            </th>
          ))}
        </tr>
      </tfoot>
    </table>
  );
}
