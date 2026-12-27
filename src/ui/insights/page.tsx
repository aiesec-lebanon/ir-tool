import { keepPreviousData, useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { type ReactNode, useMemo } from 'react';
import { canEdit } from '../../shared/access.ts';
import { PROGRAMMES, type Programme } from '../../shared/domain.ts';
import { type Home, home as homeOf, type Insights, insights as insightsOf, me, network } from '../api.ts';
import { network as map, problems, insights as words } from '../copy.ts';
import { useToday } from '../days.ts';
import { useExample } from '../example.ts';
import { Example } from '../frame/Example.tsx';
import { Frame, Waiting } from '../frame/Frame.tsx';
import { bold, Headline } from '../frame/Headline.tsx';
import { MonthsLoaded } from '../frame/MonthsLoaded.tsx';
import { Stale } from '../frame/Stale.tsx';
import { hasTalked } from '../network/headline.ts';
import { Programmes } from '../network/Programmes.tsx';
import { placeOf } from '../offices.ts';
import { staleSince, syncedAt } from '../sync.ts';
import { Conversations } from './Conversations.tsx';
import { Late } from './Late.tsx';
import { lanes, outcomes, standing, talks } from './numbers.ts';
import { Outcomes } from './Outcomes.tsx';
import { type Months, Period } from './Period.tsx';
import { Standing } from './Standing.tsx';

const YEAR: Months = 12;
const NONE: Programme[] = [];
const FEW = 8;
const { format: number } = new Intl.NumberFormat('en-GB');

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
  const counted = useQuery({
    ...insightsOf(officeId, months, home.sync.lastOkAt),
    placeholderData: keepPreviousData,
  });
  const example = useExample();
  const { late, open, people } = lanes(home, counted.data?.finished ?? [], off, today);
  const { active, by } = standing(home.partners, off);
  const stands = home.partners.some((partner) => PROGRAMMES.some((programme) => partner[programme]));
  return (
    <main className="insights" id="main">
      <Insight
        first={<Period months={months} onChange={(next) => change({ months: next === YEAR ? undefined : next })} />}
        says={words.late(late, open)}
      >
        <Programmes off={off} onChange={(next) => change({ off: next.length > 0 ? next : undefined })} />
        {people.length > 0 ? (
          <Late people={people} />
        ) : (
          <Example quiet={hasTalked(home)}>
            <Late people={lanes(example.home, example.insights([]).finished, NONE, today).people} />
          </Example>
        )}
      </Insight>
      <Insight says={words.active(active)}>
        {stands ? (
          <Standing by={by} off={off} />
        ) : (
          <Example>
            <Standing by={standing(example.home.partners, NONE).by} off={NONE} />
          </Example>
        )}
      </Insight>
      {counted.data ? (
        <Counted {...{ officeId, home, off }} data={counted.data} />
      ) : (
        <Insight says="">{counted.isError ? <p className="muted">{problems.notLoaded}</p> : <Waiting />}</Insight>
      )}
    </main>
  );
}

type CountedProps = { officeId: number; home: Home; data: Insights; off: Programme[] };

function Counted({ officeId, home, data, off }: CountedProps) {
  const offices = useSuspenseQuery(network).data;
  const { held } = useSuspenseQuery(me).data;
  const today = useToday();
  const example = useExample();
  const invented = example.insights(data.months);
  const type = offices.all.get(officeId)?.type === 'mc' ? 'mc' : 'lc';
  const eps = useMemo(
    () => outcomes(data, home.partners, type, off, offices),
    [data, home.partners, type, off, offices],
  );
  const said = useMemo(() => talks(data, off, offices), [data, off, offices]);
  const any = eps.applied + eps.approved + eps.realized > 0;
  const exampleEps = (
    <Example quiet={data.hosts.length > 0 || home.partners.some(({ approved }) => approved > 0)}>
      <Outcomes rows={outcomes(invented, [], 'mc', NONE, example.offices).rows} few={FEW} />
    </Example>
  );
  const { lastOkAt, left } = home.sync;
  return (
    <>
      {lastOkAt === null ? (
        <Insight says={words.drawing} below={<MonthsLoaded left={left} own={canEdit(held, officeId, offices.open)} />}>
          {exampleEps}
        </Insight>
      ) : (
        <Insight
          says={any ? words.outcomes(number(eps.approved), number(eps.realized), number(eps.applied)) : words.noEps}
          below={
            staleSince(home.sync) ? (
              <Stale sync={home.sync} />
            ) : (
              <p className="source ae-body-sm muted">{words.source(syncedAt(lastOkAt, today))}</p>
            )
          }
        >
          {any ? <Outcomes rows={eps.rows} few={FEW} /> : exampleEps}
        </Insight>
      )}
      <Insight says={saysTalks(said)}>
        {said.total > 0 ? (
          <Conversations officeId={officeId} months={data.months} rows={said.rows} few={FEW} />
        ) : (
          <Example quiet={hasTalked(home)}>
            <Conversations
              {...{ officeId, months: data.months, few: FEW }}
              rows={talks(invented, NONE, example.offices).rows}
            />
          </Example>
        )}
      </Insight>
    </>
  );
}

function saysTalks({ total, most, rows }: ReturnType<typeof talks>) {
  const [first] = rows;
  if (!first) return words.noTalks;
  if (rows.length === 1) return words.talksWith(total, first.name);
  return most ? words.talks(total, most) : words.talksWith(total, words.partners(rows.length));
}

type InsightProps = { first?: ReactNode; says: string; below?: ReactNode; children?: ReactNode };

/** The sentence is the finding, the picture is the proof. */
function Insight({ first, says, below, children }: InsightProps) {
  return (
    <section className="insight">
      <div className="words">
        {first}
        {says && <h2>{bold(says)}</h2>}
        {below}
      </div>
      <div className="picture">{children}</div>
    </section>
  );
}
