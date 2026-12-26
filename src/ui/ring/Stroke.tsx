import type { Programme, Status } from '../../shared/domain.ts';

const DASH: Partial<Record<Status, string>> = { prospect: '0 49', paused: '27 46' };

/** The line a status draws, as in the ring. Without a programme it is black, as in a key. */
export function Stroke({ status, programme, width = 24 }: { status: Status; programme?: Programme; width?: number }) {
  const ended = status === 'inactive';
  return (
    <svg className="stroke" width={width} height={8} aria-hidden="true">
      <line
        x1={3}
        x2={width - 3}
        y1={4}
        y2={4}
        pathLength={100}
        stroke={ended ? 'var(--ae-border-strong)' : programme ? `var(--ae-${programme})` : 'var(--ae-text)'}
        strokeLinecap="round"
        strokeWidth={ended ? 1.5 : 4.5}
        strokeDasharray={DASH[status]}
      />
    </svg>
  );
}
