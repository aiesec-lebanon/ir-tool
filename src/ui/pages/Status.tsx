import { useQuery } from '@tanstack/react-query';
import { Check, CircleAlert, CircleCheck, CircleX, Minus, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { health } from '../api.ts';
import { status as words } from '../copy.ts';
import { clock, longDay, today } from '../days.ts';
import { Waiting } from '../frame/Frame.tsx';
import { Plain } from './Plain.tsx';

const LOOKS = {
  ok: CircleCheck,
  none: CircleCheck,
  late: CircleAlert,
  failed: CircleAlert,
  unknown: CircleAlert,
  down: CircleX,
} as const;
const NIGHT = { updated: Check, failed: X, missed: Minus, waiting: null } as const;
type Outcome = keyof typeof NIGHT;

export function StatusPage() {
  const { data, isError } = useQuery(health);
  if (isError)
    return (
      <Plain title={words.title.unreachable}>
        <p className="ae-body-lg">{words.unreachable}</p>
      </Plain>
    );
  if (!data)
    return (
      <Plain title={words.title.checking}>
        <Waiting lines={6} />
      </Plain>
    );
  const { checks, nights, lastListAt } = data;
  const [first, last] = [nights[0], nights.at(-1)];
  return (
    <Plain title={words.title[data.status]}>
      <p className="ae-body-lg muted">{words.checked(clock(data.checkedAt))}</p>
      <ul className="parts">
        <Part {...words.databases} state={checks.databases} says={words.databases.state[checks.databases]} />
        <Part {...words.signIn} state={checks.signIn} says={words.signIn.state[checks.signIn]} />
        <Part {...words.officeList} state={checks.officeList} says={words.officeList.state[checks.officeList]}>
          {lastListAt && (
            <p className="ae-body-sm">{words.lastList(longDay(today(new Date(lastListAt))), clock(lastListAt))}</p>
          )}
          {first && last && (
            <>
              <h3 className="ae-label">{words.nights(nights.length)}</h3>
              <ol className="nights">
                {nights.map(({ day, outcome }) => (
                  <Night key={day} outcome={outcome} says={`${longDay(day)}: ${words.outcome[outcome]}`} />
                ))}
              </ol>
              <p className="nights__ends ae-caption muted" aria-hidden>
                <span>{longDay(first.day)}</span>
                <span>{longDay(last.day)}</span>
              </p>
              <ul className="nights__key ae-caption muted" aria-hidden>
                {(Object.keys(NIGHT) as Outcome[]).map((outcome) => (
                  <Night key={outcome} outcome={outcome} shown={words.outcome[outcome]} />
                ))}
              </ul>
            </>
          )}
        </Part>
      </ul>
    </Plain>
  );
}

type PartProps = { name: string; about: string; state: keyof typeof LOOKS; says: string; children?: ReactNode };

function Part({ name, about, state, says, children }: PartProps) {
  const Icon = LOOKS[state];
  return (
    <li>
      <h2 className="ae-body-lg">{name}</h2>
      <p className="parts__state ae-body" data-state={state}>
        <Icon size={20} aria-hidden />
        {says}
      </p>
      <p className="ae-body muted">{about}</p>
      {children}
    </li>
  );
}

function Night({ outcome, says, shown }: { outcome: Outcome; says?: string; shown?: string }) {
  const Icon = NIGHT[outcome];
  return (
    <li title={says}>
      <span className="night" data-outcome={outcome}>
        {Icon && <Icon size={16} aria-hidden />}
        {says && <span className="ae-sr-only">{says}</span>}
      </span>
      {shown}
    </li>
  );
}
