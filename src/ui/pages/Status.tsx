import { useQuery } from '@tanstack/react-query';
import { Check, CircleAlert, CircleCheck, CircleX, Minus, TriangleAlert, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { type Health, health } from '../api.ts';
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
const DAY = { ok: Check, part: TriangleAlert, down: X, missed: Minus, waiting: null } as const;
type Outcome = keyof typeof DAY;
type Day = Health['days']['databases'][number];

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
  const { checks, days, lastListAt } = data;
  return (
    <Plain title={words.title[data.status]}>
      <p className="ae-body-lg muted">{words.checked(clock(data.checkedAt))}</p>
      <ul className="parts">
        <Part
          {...words.databases}
          state={checks.databases}
          says={words.databases.state[checks.databases]}
          days={days.databases}
        />
        <Part {...words.signIn} state={checks.signIn} says={words.signIn.state[checks.signIn]} days={days.signIn} />
        <Part
          {...words.officeList}
          state={checks.officeList}
          says={words.officeList.state[checks.officeList]}
          days={days.officeList}
        >
          {lastListAt && (
            <p className="ae-body-sm">{words.lastList(longDay(today(new Date(lastListAt))), clock(lastListAt))}</p>
          )}
        </Part>
      </ul>
      <ul className="days__key ae-caption muted" aria-hidden>
        {(Object.keys(DAY) as Outcome[]).map((outcome) => (
          <li key={outcome}>
            <Box outcome={outcome} />
            {words.outcome[outcome]}
          </li>
        ))}
      </ul>
    </Plain>
  );
}

type PartProps = {
  name: string;
  about: string;
  state: keyof typeof LOOKS;
  says: string;
  days: Day[];
  children?: ReactNode;
};

function Part({ name, about, state, says, days, children }: PartProps) {
  const Icon = LOOKS[state];
  const [first, last] = [days[0], days.at(-1)];
  return (
    <li>
      <h2 className="ae-body-lg">{name}</h2>
      <p className="parts__state ae-body" data-state={state}>
        <Icon size={20} aria-hidden />
        {says}
      </p>
      <p className="ae-body muted">{about}</p>
      {children}
      <h3 className="ae-label">{words.days(days.length)}</h3>
      <ol className="days">
        {days.map((day) => (
          <li key={day.day} title={spokenDay(day)}>
            <Box outcome={day.outcome} />
            <span className="ae-sr-only">{spokenDay(day)}</span>
          </li>
        ))}
      </ol>
      {first && last && (
        <p className="days__ends ae-caption muted" aria-hidden>
          <span>{longDay(first.day)}</span>
          <span>{longDay(last.day)}</span>
        </p>
      )}
    </li>
  );
}

const spokenDay = ({ day, outcome, downFor }: Day) =>
  `${longDay(day)}: ${outcome === 'part' ? words.downFor(downFor) : words.outcome[outcome]}`;

function Box({ outcome }: { outcome: Outcome }) {
  const Icon = DAY[outcome];
  return (
    <span className="day" data-outcome={outcome}>
      {Icon && <Icon size={16} aria-hidden />}
    </span>
  );
}
