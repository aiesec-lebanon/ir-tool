import { keepPreviousData, useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { useNavigate, useParams, useSearch } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import type { Programme } from '../../shared/domain.ts';
import { type Home, home as homeOf, insights as insightsOf, network } from '../api.ts';
import { network as map, problems, insights as words } from '../copy.ts';
import { useToday } from '../days.ts';
import { Frame, Waiting } from '../frame/Frame.tsx';
import { bold, Headline } from '../frame/Headline.tsx';
import { Programmes } from '../network/Programmes.tsx';
import { placeOf } from '../offices.ts';
import { Late } from './Late.tsx';
import { lanes, standing } from './numbers.ts';
import { type Months, Period } from './Period.tsx';
import { Standing } from './Standing.tsx';

const YEAR: Months = 12;
const NONE: Programme[] = [];

export function InsightsPage() {
  const { officeId } = useParams({ from: '/signed-in/o/$officeId' });
  const { data, isError } = useQuery(homeOf(officeId));
  const offices = useSuspenseQuery(network).data;
  if (!data) return <Frame words={isError ? <Headline>{problems.broken.title}</Headline> : <Waiting lines={6} />} />;
  if (data.members.length === 0)
    return <Frame words={<Headline>{map.unused(placeOf(officeId, offices).name)}</Headline>} />;
  return <Shown officeId={officeId} home={data} />;
}

function Shown({ officeId, home }: { officeId: number; home: Home }) {
  const { months = YEAR, off = NONE } = useSearch({ from: '/signed-in/o/$officeId/insights' });
  const navigate = useNavigate({ from: '/o/$officeId/insights' });
  const change = (search: { months?: Months | undefined; off?: Programme[] | undefined }) =>
    navigate({ search: (old) => ({ ...old, ...search }), replace: true, resetScroll: false });
  const today = useToday();
  const { data } = useQuery({ ...insightsOf(officeId, months), placeholderData: keepPreviousData });
  const { late, open, people } = lanes(home, data?.finished ?? [], off, today);
  const { active, by } = standing(home.partners, off);
  return (
    <main className="insights" id="main">
      <Insight
        first={<Period months={months} onChange={(next) => change({ months: next === YEAR ? undefined : next })} />}
        says={words.late(late, open)}
      >
        <Programmes off={off} onChange={(next) => change({ off: next.length > 0 ? next : undefined })} />
        <Late people={people} />
      </Insight>
      <Insight says={words.active(active)}>
        <Standing by={by} off={off} />
      </Insight>
    </main>
  );
}

/** The sentence is the finding, the picture is the proof. */
function Insight({ first, says, children }: { first?: ReactNode; says: string; children: ReactNode }) {
  return (
    <section className="insight">
      <div className="words">
        {first}
        <h2>{bold(says)}</h2>
      </div>
      <div className="picture">{children}</div>
    </section>
  );
}
