import { FIRST_MONTHS } from '../../shared/exchange.ts';
import { Progress } from '../aiesec/Progress.tsx';
import { firstDay, spoken } from '../copy.ts';
import { monthNow } from '../sync.ts';

/** How far the first sync is. */
export function MonthsLoaded({ left, own }: { left: number; own: boolean }) {
  const month = monthNow(left);
  return (
    <div className="loaded">
      <Progress value={month} max={FIRST_MONTHS} label={spoken.months} valueText={`${month}`} hideLabel />
      {own && <p className="ae-body muted">{firstDay.progress(month, FIRST_MONTHS)}</p>}
    </div>
  );
}
