import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { insights as words } from '../copy.ts';
import { monthName, monthShort } from '../days.ts';
import { usePhone } from '../frame/media.ts';
import type { talks } from './numbers.ts';
import { More, Who } from './Rows.tsx';

const ONE = 12;
const BIGGEST = 32;
/** Twice as many conversations cover twice the area. */
const sizeOf = (count: number, biggest: number) => Math.min(biggest, ONE * Math.sqrt(count));

type Props = { officeId: number; months: string[]; rows: ReturnType<typeof talks>['rows']; few: number };

/** A dot per partner and month. */
export function Conversations({ officeId, months, rows, few }: Props) {
  const [all, setAll] = useState(false);
  const phone = usePhone();
  return (
    <>
      <table
        className="chart talks ae-body"
        data-many={months.length > 12 || undefined}
        data-lcs={rows.some(({ country }) => country) || undefined}
      >
        <caption className="ae-sr-only">{words.talksTable}</caption>
        <thead className="ae-caption muted">
          <tr>
            <th scope="col">
              <span className="ae-sr-only">{words.columns.partner}</span>
            </th>
            {months.map((month) => (
              <th key={month} scope="col" className="mid">
                <abbr title={monthName(month)}>{monthShort(month).slice(0, phone ? 1 : 3)}</abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {(all ? rows : rows.slice(0, few)).map(({ byMonth, ...place }, index) => (
            <tr key={place.id}>
              <th scope="row">
                <Link
                  id={`talks-${index}`}
                  to="/o/$officeId/partners/$partnerId"
                  params={{ officeId, partnerId: place.id }}
                >
                  <Who {...place} />
                </Link>
              </th>
              {byMonth.map((count, i) => {
                const size = sizeOf(count, phone ? 20 : BIGGEST);
                return (
                  <td key={months[i]} className="mid">
                    {count > 0 && (
                      <i
                        className="bubble"
                        role="img"
                        aria-label={`${count}`}
                        style={{ width: size, aspectRatio: 1 }}
                      />
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <More all={all} few={few} count={rows.length} then={`talks-${few}`} onAll={() => setAll(true)} />
    </>
  );
}
