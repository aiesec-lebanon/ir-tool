import type { CSSProperties } from 'react';
import { ago, insights as words } from '../copy.ts';
import { dueName, useToday } from '../days.ts';
import { firstName } from '../offices.ts';
import { type lanes, placesOn, TODAY_AT } from './numbers.ts';

type People = ReturnType<typeof lanes>['people'];
const at = (left: number, aside = 0): CSSProperties => ({ left: `${left}%`, marginInlineStart: aside });

/** A line per person. Left of Today is late, right is coming. */
export function Late({ people }: { people: People }) {
  const today = useToday();
  if (people.length === 0) return null;
  return (
    <table className="lanes ae-body">
      <caption className="ae-sr-only">{words.lanes}</caption>
      <thead className="ae-caption muted">
        <tr>
          <th scope="col">
            <span className="ae-sr-only">{words.person}</span>
          </th>
          <th scope="col">
            <span className="ae-sr-only">{words.due}</span>
            <span className="lane" aria-hidden>
              <b style={at(TODAY_AT)}>{words.today}</b>
            </span>
          </th>
          {people.some(({ usually }) => usually !== null) ? <th scope="col">{words.usually}</th> : <td />}
        </tr>
      </thead>
      <tbody>
        {people.map(({ id, name, due, usually }) => (
          <tr key={id}>
            <th scope="row">{firstName(name)}</th>
            <td>
              <span className="ae-sr-only">
                {due.map(({ dueOn }) => dueName(dueOn, today)).join(', ') || words.nothingDue}
              </span>
              <span className="lane" aria-hidden>
                <i className="lane__today" style={at(TODAY_AT)} />
                {placesOn(due.map(({ days }) => days)).map(({ days, left, aside }, i) =>
                  days < 0 ? (
                    <span
                      key={due[i]?.id}
                      className="bead-late"
                      data-over={aside !== 0 || undefined}
                      style={at(left, aside)}
                    >
                      {-days}
                    </span>
                  ) : (
                    <span key={due[i]?.id} className="dot" style={at(left, aside)} />
                  ),
                )}
              </span>
            </td>
            <td className="num">
              {usually !== null && (usually < 0.5 ? words.sameDay : ago.days(Math.round(usually)))}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
