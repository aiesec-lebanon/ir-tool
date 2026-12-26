import { PROGRAMMES } from '../../shared/domain.ts';
import { count, type Months, monthsBack, STAGES } from '../../shared/exchange.ts';
import { partner as words } from '../copy.ts';

const YEAR = 12;

export function EpsSent({ months }: { months: Months }) {
  const year = monthsBack(YEAR);
  const totals = STAGES.map((stage) => ({ stage, total: count(months, stage, year) }));
  // An approval can belong to an application from before, so applied is not always the most.
  const most = Math.max(1, ...totals.map(({ total }) => total));
  return (
    <section>
      <h2 className="eps ae-label">{words.epsSent}</h2>
      <dl className="funnel ae-body-sm">
        {totals.map(({ stage, total }) => (
          <div key={stage}>
            <dt>{words[stage]}</dt>
            <dd>
              <span className="bars" aria-hidden>
                {PROGRAMMES.map((programme) => {
                  const share = count(months, stage, year, [programme]) / most;
                  return (
                    share > 0 && <i key={programme} data-programme={programme} style={{ width: `${share * 100}%` }} />
                  );
                })}
              </span>
              <span className="num">{total}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
