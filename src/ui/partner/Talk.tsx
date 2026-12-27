import { Link } from '@tanstack/react-router';
import { Check } from 'lucide-react';
import { Button } from '../aiesec/Button.tsx';
import type { Home, Partnership } from '../api.ts';
import { PROGRAMME, TOPIC, TYPE, followUps as told, partner as words } from '../copy.ts';
import { dayName, daysBetween, dueName, useToday } from '../days.ts';
import { useDone } from '../done.tsx';
import { usePhone } from '../frame/media.ts';
import { HOW } from '../log/how.ts';
import { firstName } from '../offices.ts';

export type TalkShown = Partnership['communications'][number];
export type TalkProps = {
  officeId: number;
  home: Home;
  mayEdit: boolean;
  talk: TalkShown;
  /** Pressing it opens the panel. */
  opens?: boolean;
};

/** One conversation with what follows from it. */
export function Talk({ officeId, home, mayEdit, talk, opens = false }: TalkProps) {
  const today = useToday();
  const Sign = HOW[talk.type];
  const nameOf = (id: number) => firstName(home.members.find((member) => member.id === id)?.name ?? '');
  const author = nameOf(talk.authorId);
  const day = dayName(talk.occurredOn, today);
  const how = author ? `${TYPE[talk.type]}, ${author}` : TYPE[talk.type];
  const open = talk.followUps.find(({ id }) => home.openFollowUps.some((followUp) => followUp.id === id));
  return (
    <>
      <header className="step__when">
        <h2 className="ae-h4">
          {opens ? (
            <Link
              id={`talk-${talk.id}`}
              className="step__open"
              to="."
              search={(old) => ({ ...old, edit: talk.id })}
              draggable={false}
              aria-label={`${day}. ${how}. ${TOPIC[talk.topic]}`}
            >
              {day}
            </Link>
          ) : (
            day
          )}
        </h2>
        <p className="ae-body-sm muted">{how}</p>
      </header>
      <span className="step__bead">
        <Sign size={18} aria-hidden />
      </span>
      <p className="step__about ae-label">
        {talk.programme && (
          <>
            <i className="swatch" data-programme={talk.programme} />
            <span className="ae-sr-only">{PROGRAMME[talk.programme]}</span>
          </>
        )}
        {TOPIC[talk.topic]}
      </p>
      <p className="step__note ae-body">{talk.notes}</p>
      {talk.followUps.map((followUp) => (
        <Next
          key={followUp.id}
          officeId={officeId}
          followUp={{ ...followUp, partnerId: talk.partnerId, programme: talk.programme }}
          // The home answer knows first what was just marked done.
          open={followUp === open}
          mayReopen={mayEdit && !open}
          who={nameOf(followUp.assigneeId)}
          mayEdit={mayEdit}
        />
      ))}
    </>
  );
}

type NextProps = {
  officeId: number;
  followUp: Home['openFollowUps'][number];
  open: boolean;
  /** Only one can be open. */
  mayReopen: boolean;
  who: string;
  mayEdit: boolean;
};

function Next({ officeId, followUp, open, mayReopen, who, mayEdit }: NextProps) {
  const today = useToday();
  const { done, reopen } = useDone(officeId);
  const phone = usePhone();
  const { what, dueOn } = followUp;
  const late = daysBetween(dueOn, today);
  // Done or open again, the other button takes its place.
  const same = { id: `next-${followUp.id}`, 'data-then': `next-${followUp.id}` };
  if (!open)
    return (
      <div className="step__next">
        {mayReopen ? (
          <button
            {...same}
            type="button"
            className="bead-done"
            aria-label={words.reopen(what)}
            onClick={() => reopen(followUp)}
          >
            <Check size={16} strokeWidth={2.5} aria-hidden />
          </button>
        ) : (
          <span className="bead-done">
            <Check size={16} strokeWidth={2.5} aria-hidden />
          </span>
        )}
        <p className="ae-body-sm muted">{what}</p>
      </div>
    );
  return (
    <div className="step__next" data-late={late > 0 || undefined}>
      {late > 0 ? (
        <span className="bead-late" role="img" aria-label={told.daysLate(late)}>
          {late}
        </span>
      ) : (
        <span className="bead-open" />
      )}
      <div className={phone ? 'ae-body' : 'ae-body-sm'}>
        <p className="step__what">{what}</p>
        {!(phone && late > 0) && (
          <p className="muted">{words.due(who, late > 0 ? dayName(dueOn, today) : dueName(dueOn, today))}</p>
        )}
        {mayEdit && !phone && (
          <Button {...same} size="sm" iconStart={<Check size={16} aria-hidden />} onClick={() => done(followUp)}>
            {words.markDone}
          </Button>
        )}
      </div>
      {mayEdit && phone && (
        <Button {...same} size="lg" iconOnly aria-label={told.markDone(what)} onClick={() => done(followUp)}>
          <Check size={20} aria-hidden />
        </Button>
      )}
    </div>
  );
}
