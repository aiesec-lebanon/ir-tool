import { Check } from 'lucide-react';
import { Button } from '../aiesec/Button.tsx';
import type { Home, Partnership } from '../api.ts';
import { PROGRAMME, TOPIC, TYPE, followUps as told, partner as words } from '../copy.ts';
import { dayName, daysBetween, dueName, useToday } from '../days.ts';
import { useDone } from '../done.tsx';
import { HOW } from '../log/how.ts';
import { firstName } from '../offices.ts';

type Conversation = Partnership['communications'][number];
export type TalkProps = { officeId: number; home: Home; mayEdit: boolean; talk: Conversation };

/** One conversation with what follows from it. */
export function Talk({ officeId, home, mayEdit, talk }: TalkProps) {
  const today = useToday();
  const Sign = HOW[talk.type];
  const nameOf = (id: number) => firstName(home.members.find((member) => member.id === id)?.name ?? '');
  const author = nameOf(talk.authorId);
  return (
    <>
      <header className="step__when">
        <h2 className="ae-h4">{dayName(talk.occurredOn, today)}</h2>
        <p className="ae-body-sm muted">{author ? `${TYPE[talk.type]}, ${author}` : TYPE[talk.type]}</p>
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
          followUp={{ ...followUp, partnerId: talk.partnerId }}
          // The home answer knows first what was just marked done.
          open={home.openFollowUps.some(({ id }) => id === followUp.id)}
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
  who: string;
  mayEdit: boolean;
};

function Next({ officeId, followUp, open, who, mayEdit }: NextProps) {
  const today = useToday();
  const { done, reopen } = useDone(officeId);
  const { what, dueOn } = followUp;
  const late = daysBetween(dueOn, today);
  if (!open)
    return (
      <div className="step__next">
        {mayEdit ? (
          <button type="button" className="bead-done" aria-label={words.reopen(what)} onClick={() => reopen(followUp)}>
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
      <div className="ae-body-sm">
        <p className="step__what">{what}</p>
        <p className="muted">{words.due(who, late > 0 ? dayName(dueOn, today) : dueName(dueOn, today))}</p>
        {mayEdit && (
          <Button size="sm" iconStart={<Check size={16} aria-hidden />} onClick={() => done(followUp)}>
            {words.markDone}
          </Button>
        )}
      </div>
    </div>
  );
}
