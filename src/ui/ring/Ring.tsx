import { PROGRAMMES, type Programme, type Status } from '../../shared/domain.ts';
import { network, PROGRAMME, STATUS } from '../copy.ts';

export type Statuses = Partial<Record<Programme, Status>>;

// Degrees, clockwise from 3 o'clock.
const START: Record<Programme, number> = { gv: -90, gta: 30, gte: 150 };

type Props = {
  statuses: Statuses;
  // Days late. Zero or less: open, not late. Null: nothing open.
  late: number | null;
  size?: number;
};

export function Ring({ statuses, late, size = 44 }: Props) {
  const c = size / 2;
  const width = Math.max(3, size * 0.1);
  const r = c - width / 2 - 0.5;
  const gap = 11 + 60 / size;
  return (
    <svg
      className="ring"
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={ringLabel(statuses, late)}
    >
      <circle cx={c} cy={c} r={r} fill="var(--ae-surface)" />
      {PROGRAMMES.map((programme) => (
        <path
          key={programme}
          d={arc(c, r, START[programme] + gap, START[programme] + 120 - gap)}
          pathLength={100}
          fill="none"
          strokeLinecap="round"
          {...stroke(programme, statuses[programme], width)}
        />
      ))}
      {late !== null && late > 0 && (
        <>
          <circle cx={c} cy={c} r={size * 0.29} fill="var(--ae-ink)" />
          <text
            x={c}
            y={c}
            dy="0.35em"
            textAnchor="middle"
            fontSize={size * 0.32}
            fontWeight="700"
            fill="var(--ae-on-ink)"
          >
            {late}
          </text>
        </>
      )}
      {late !== null && late <= 0 && <circle cx={c} cy={c} r={size * 0.085} fill="var(--ae-ink)" />}
    </svg>
  );
}

function stroke(programme: Programme, status: Status | undefined, width: number) {
  const colour = `var(--ae-${programme})`;
  switch (status) {
    case 'active':
      return { stroke: colour, strokeWidth: width };
    case 'prospect':
      return { stroke: colour, strokeWidth: width, strokeDasharray: '0 49', strokeDashoffset: -1 };
    case 'paused':
      return { stroke: colour, strokeWidth: width, strokeDasharray: '27 46' };
    case 'inactive':
      return { stroke: 'var(--ae-border-strong)', strokeWidth: Math.max(1.75, width * 0.36) };
    default:
      return { stroke: 'var(--ring-track)', strokeWidth: 1.5 };
  }
}

function arc(c: number, r: number, from: number, to: number) {
  const at = (degrees: number) => {
    const a = (degrees * Math.PI) / 180;
    return `${(c + r * Math.cos(a)).toFixed(2)} ${(c + r * Math.sin(a)).toFixed(2)}`;
  };
  return `M${at(from)}A${r} ${r} 0 0 1 ${at(to)}`;
}

export function ringLabel(statuses: Statuses, late: number | null): string {
  const set = PROGRAMMES.flatMap((p) => {
    const status = statuses[p];
    return status ? [`${PROGRAMME[p]} ${STATUS[status].name.toLowerCase()}`] : [];
  });
  const waiting = late === null ? network.open.none : late > 0 ? network.open.late(late) : network.open.soon;
  return `${set.join(', ') || network.noProgramme}. ${waiting}.`;
}
