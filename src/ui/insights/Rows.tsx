import { insights as words } from '../copy.ts';
import type { Place } from '../offices.ts';

/** On one line the country follows in grey. */
export const Who = ({ name, country }: Pick<Place, 'name' | 'country'>) => (
  <span className="named">
    {name}
    {country && <span className="ae-body-sm muted"> {country}</span>}
  </span>
);

type MoreProps = { all: boolean; few: number; count: number; then: string; onAll: () => void };

export function More({ all, few, count, then, onAll }: MoreProps) {
  if (all || count <= few) return null;
  return (
    <button type="button" className="link more ae-body" data-then={then} onClick={onAll}>
      {words.all(count)}
    </button>
  );
}
