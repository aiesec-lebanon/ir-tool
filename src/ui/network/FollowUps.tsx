import { useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Avatar } from '../aiesec/Avatar.tsx';
import { type FollowUp, type Home, network } from '../api.ts';
import { followUps as words } from '../copy.ts';
import { dueName, useToday } from '../days.ts';
import { useDone } from '../done.tsx';
import { placeOf } from '../offices.ts';

const STAYS_TICKED = 600;

type Props = {
  officeId: number;
  followUps: FollowUp[];
  members: Home['members'];
  mayTick: boolean;
  showWho: boolean;
  pointed: number | null;
  onPoint: (partnerId: number | null) => void;
};

export function FollowUps({ officeId, followUps, members, mayTick, showWho, pointed, onPoint }: Props) {
  // A row that goes never says that the pointer left it.
  const { ticked, tick } = useTicks(officeId, () => onPoint(null));
  const rows = [...followUps.filter(({ id }) => !ticked.some((t) => t.id === id)), ...ticked].sort(
    (a, b) => a.dueOn.localeCompare(b.dueOn) || a.id - b.id,
  );
  return (
    <ul className="dues">
      {rows.map((followUp, index) => (
        <Due
          key={followUp.id}
          tickId={`tick-${index}`}
          officeId={officeId}
          followUp={followUp}
          who={showWho ? members.find(({ id }) => id === followUp.assigneeId)?.name : undefined}
          ticked={ticked.includes(followUp)}
          dim={pointed !== null && pointed !== followUp.partnerId}
          onPoint={onPoint}
          onTick={mayTick ? () => tick(followUp) : undefined}
        />
      ))}
    </ul>
  );
}

/** A ticked row stays a moment, so the tick is seen. */
function useTicks(officeId: number, onGone: () => void) {
  const { done } = useDone(officeId);
  const [ticked, setTicked] = useState<FollowUp[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const release = (id: number) => {
    setTicked((list) => list.filter((followUp) => followUp.id !== id));
    onGone();
  };
  const tick = (followUp: FollowUp) => {
    setTicked((list) => [...list, followUp]);
    timers.current.push(setTimeout(release, STAYS_TICKED, followUp.id));
    done(followUp, () => release(followUp.id));
  };
  return { ticked, tick };
}

type DueProps = {
  /** By place: when a row goes, the next one has it. */
  tickId: string;
  officeId: number;
  followUp: FollowUp;
  who: string | undefined;
  ticked: boolean;
  dim: boolean;
  onPoint: (partnerId: number | null) => void;
  onTick: (() => void) | undefined;
};

function Due({ tickId, officeId, followUp, who, ticked, dim, onPoint, onTick }: DueProps) {
  const offices = useSuspenseQuery(network).data;
  const today = useToday();
  const { what, dueOn, partnerId } = followUp;
  return (
    <li
      className="due"
      data-then={tickId}
      data-late={dueOn < today || undefined}
      data-dim={dim || undefined}
      onPointerEnter={() => onPoint(partnerId)}
      onPointerLeave={() => onPoint(null)}
      onFocus={() => onPoint(partnerId)}
      onBlur={() => onPoint(null)}
    >
      {onTick && (
        <button
          type="button"
          id={tickId}
          className="tick"
          aria-label={words.markDone(what)}
          aria-pressed={ticked}
          onClick={ticked ? undefined : onTick}
        >
          <Check size={16} strokeWidth={2.5} aria-hidden />
        </button>
      )}
      <Link className="due__text" to="/o/$officeId/partners/$partnerId" params={{ officeId, partnerId }}>
        <span className="ae-body">{what}</span>
        <span className="ae-body-sm muted">
          {placeOf(partnerId, offices).name}, <b>{dueName(dueOn, today)}</b>
        </span>
      </Link>
      {who && <Avatar name={who} size="sm" />}
    </li>
  );
}
