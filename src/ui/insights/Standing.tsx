import { PROGRAMMES, type Programme, type Status } from '../../shared/domain.ts';
import { PROGRAMME, PROGRAMME_SHORT, STATUS, insights as words } from '../copy.ts';
import { usePhone } from '../frame/media.ts';
import type { standing } from './numbers.ts';

const ORDER: Status[] = ['active', 'prospect', 'paused', 'inactive'];
const DASH: Partial<Record<Status, string>> = { prospect: '0 6.28', paused: '5 7.57' };

/** One small ring per partner, drawn as its arc in the map. */
export function Standing({ by, off }: { by: ReturnType<typeof standing>['by']; off: readonly Programme[] }) {
  const phone = usePhone();
  const names = phone ? PROGRAMME_SHORT : PROGRAMME;
  const shown = PROGRAMMES.filter((programme) => !off.includes(programme));
  return (
    <table className="chart standing ae-body">
      <caption className="ae-sr-only">{words.standing}</caption>
      <thead className={phone ? 'ae-caption' : 'ae-label'}>
        <tr>
          <th scope="col">
            <span className="ae-sr-only">{words.status}</span>
          </th>
          {PROGRAMMES.map((programme) => (
            <th key={programme} scope="col">
              {shown.includes(programme) && (
                <span className="standing__name">
                  <i className="swatch" data-programme={programme} />
                  {names[programme]}
                </span>
              )}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {ORDER.map((status) => (
          <tr key={status}>
            <th scope="row">{STATUS[status].name}</th>
            {PROGRAMMES.map((programme) => (
              <td key={programme}>
                {shown.includes(programme) && by[status][programme] > 0 && (
                  <span className="standing__cell">
                    <b className="num">{by[status][programme]}</b>
                    <Units status={status} programme={programme} count={by[status][programme]} />
                  </span>
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Units({ status, programme, count }: { status: Status; programme: Programme; count: number }) {
  const ended = status === 'inactive';
  return (
    <span className="units" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the rings are all the same
        <svg key={i} width={16} height={16} aria-hidden="true">
          <circle
            cx={8}
            cy={8}
            r={6}
            fill="none"
            stroke={ended ? 'var(--ae-border-strong)' : `var(--ae-${programme})`}
            strokeLinecap="round"
            strokeWidth={ended ? 1.25 : 3}
            strokeDasharray={DASH[status]}
          />
        </svg>
      ))}
    </span>
  );
}
