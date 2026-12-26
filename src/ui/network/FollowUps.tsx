import { useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Avatar } from '../aiesec/Avatar.tsx';
import { useToast } from '../aiesec/Toast.tsx';
import { type FollowUp, type Home, network } from '../api.ts';
import { useFinish } from '../changes.ts';
import { followUps as words } from '../copy.ts';
import { dueName, useToday } from '../days.ts';
import { placeOf } from '../offices.ts';

const STAYS_TICKED = 600;

type Props = { officeId: number; followUps: FollowUp[]; members: Home['members']; mayTick: boolean; showWho: boolean };

export function FollowUps({ officeId, followUps, members, mayTick, showWho }: Props) {
  const { ticked, tick } = useTicks(officeId);
  const rows = [...followUps.filter(({ id }) => !ticked.some((t) => t.id === id)), ...ticked].sort(
    (a, b) => a.dueOn.localeCompare(b.dueOn) || a.id - b.id,
  );
  return (
    <ul className="dues">
      {rows.map((followUp) => (
        <Due
          key={followUp.id}
          officeId={officeId}
          followUp={followUp}
          who={showWho ? members.find(({ id }) => id === followUp.assigneeId)?.name : undefined}
          ticked={ticked.includes(followUp)}
          onTick={mayTick ? () => tick(followUp) : undefined}
        />
      ))}
    </ul>
  );
}

/** A ticked row stays a moment, so the tick is seen. */
function useTicks(officeId: number) {
  const finish = useFinish(officeId);
  const toast = useToast();
  const [ticked, setTicked] = useState<FollowUp[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const release = (id: number) => setTicked((list) => list.filter((followUp) => followUp.id !== id));
  const refused = (id: number) => {
    release(id);
    toast.show({ tone: 'danger', title: words.failed });
  };
  const tick = (followUp: FollowUp) => {
    setTicked((list) => [...list, followUp]);
    timers.current.push(setTimeout(release, STAYS_TICKED, followUp.id));
    const shown = toast.show({
      title: words.done,
      action: {
        label: words.undo,
        onClick: () => {
          toast.dismiss(shown);
          release(followUp.id);
          finish.mutate({ followUp, done: false }, { onError: () => refused(followUp.id) });
        },
      },
    });
    finish.mutateAsync({ followUp, done: true }).catch(() => {
      toast.dismiss(shown);
      refused(followUp.id);
    });
  };
  return { ticked, tick };
}

type DueProps = {
  officeId: number;
  followUp: FollowUp;
  who: string | undefined;
  ticked: boolean;
  onTick: (() => void) | undefined;
};

function Due({ officeId, followUp, who, ticked, onTick }: DueProps) {
  const offices = useSuspenseQuery(network).data;
  const today = useToday();
  const { what, dueOn, partnerId } = followUp;
  return (
    <li className="due" data-late={dueOn < today || undefined}>
      {onTick && (
        <button
          type="button"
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
