import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { FileUp, List, Orbit } from 'lucide-react';
import { lazy, type ReactNode, Suspense, useCallback, useMemo, useState } from 'react';
import { canEdit } from '../../shared/access.ts';
import { type FollowUp, type Home, home, me, network } from '../api.ts';
import { firstDay, network as map, problems, spoken, followUps as words } from '../copy.ts';
import { since, useToday } from '../days.ts';
import { useExample } from '../example.ts';
import { Example } from '../frame/Example.tsx';
import { Frame, Waiting } from '../frame/Frame.tsx';
import { Headline } from '../frame/Headline.tsx';
import { MonthsLoaded } from '../frame/MonthsLoaded.tsx';
import { usePhone, useWide } from '../frame/media.ts';
import { Segment } from '../frame/Segment.tsx';
import { Stale } from '../frame/Stale.tsx';
import { fullName, placeOf } from '../offices.ts';
import { FollowUps } from './FollowUps.tsx';
import { hasTalked, headline } from './headline.ts';
import { PartnerList, PartnerRows } from './PartnerList.tsx';
import { Programmes } from './Programmes.tsx';
import { viewsOf } from './partners.ts';
import type { NetworkSearch } from './search.ts';

const NetworkMap = lazy(() => import('./Map.tsx'));

export function NetworkPage() {
  const { officeId } = useParams({ from: '/signed-in/o/$officeId' });
  const { data, isError } = useQuery(home(officeId));
  if (data) return <Shown officeId={officeId} home={data} />;
  return <Frame words={isError ? <Headline>{problems.broken.title}</Headline> : <Waiting lines={6} />} />;
}

function Shown({ officeId, home }: { officeId: number; home: Home }) {
  const { held, id } = useSuspenseQuery(me).data;
  const offices = useSuspenseQuery(network).data;
  const search = useSearch({ from: '/signed-in/o/$officeId/' });
  const wide = useWide();
  const phone = usePhone();
  // A phone has none of the switches, so what they say does not count there.
  const { who = 'mine', off = [], sort = 'lastTalked', view = wide ? 'map' : 'list' } = phone ? {} : search;
  const [pointed, setPointed] = useState<number | null>(null);
  const navigate = useNavigate({ from: '/o/$officeId' });
  const change = (search: Partial<NetworkSearch>) =>
    navigate({ search: (old) => ({ ...old, ...search }), replace: true, resetScroll: false });
  const today = useToday();
  const own = canEdit(held, officeId, offices.open);
  const team = !own || who === 'team';
  const shown = useMemo(
    () => home.openFollowUps.filter(({ assigneeId }) => team || assigneeId === id),
    [home.openFollowUps, team, id],
  );
  const example = useExample();
  const none = home.partners.length === 0;
  const everyone = useMemo(
    () =>
      none
        ? viewsOf(example.home.partners, example.home.openFollowUps, example.offices, today)
        : viewsOf(home.partners, shown, offices, today),
    [none, example, home.partners, shown, offices, today],
  );
  const partners = none ? everyone : viewsOf(home.partners, shown, offices, today, off);
  const regionName = useCallback((id: number) => offices.all.get(id)?.name ?? '', [offices]);
  const orExample = (partners: ReactNode) => (none ? <Example>{partners}</Example> : partners);
  const toolbar = (
    <div className="toolbar">
      <Programmes off={off} onChange={(next) => change({ off: next.length > 0 ? next : undefined })} />
      <Segment
        label={spoken.view}
        options={{
          map: (
            <>
              <Orbit size={16} aria-hidden />
              {map.map}
            </>
          ),
          list: (
            <>
              <List size={16} aria-hidden />
              {map.list}
            </>
          ),
        }}
        value={view}
        onChange={(next) => change({ view: next })}
      />
    </div>
  );
  return (
    <Frame
      words={
        <>
          <Says {...{ home, shown, officeId, today, own }} />
          {own && !phone && home.openFollowUps.length > 0 && (
            <div className="whose">
              <Segment
                label={spoken.whose}
                options={{ mine: words.mine, team: words.team }}
                value={who}
                onChange={(next) => change({ who: next === 'team' ? next : undefined })}
              />
            </div>
          )}
          <FollowUps
            officeId={officeId}
            followUps={shown}
            members={home.members}
            started={hasTalked(home)}
            mayTick={own}
            showWho={team}
            pointed={view === 'map' ? pointed : null}
            onPoint={setPointed}
          />
          <Stale sync={home.sync} />
        </>
      }
      picture={
        phone ? (
          orExample(<PartnerRows officeId={officeId} partners={partners} />)
        ) : (
          <div className={view === 'map' ? 'map' : 'listed'}>
            {!none && toolbar}
            {orExample(
              view === 'map' ? (
                <Suspense fallback={<div aria-busy="true" />}>
                  <NetworkMap {...{ officeId, everyone, partners, regionName, pointed }} onPoint={setPointed} />
                </Suspense>
              ) : (
                <PartnerList
                  officeId={officeId}
                  partners={partners}
                  sort={sort}
                  onSort={(next) => change({ sort: next === 'lastTalked' ? undefined : next })}
                />
              ),
            )}
          </div>
        )
      }
    />
  );
}

function Says(props: { home: Home; shown: FollowUp[]; officeId: number; today: string; own: boolean }) {
  const { home, shown, officeId, today, own } = props;
  const offices = useSuspenseQuery(network).data;
  const says = headline(home, shown, today);
  switch (says.kind) {
    case 'unused':
      return <Headline>{map.unused(placeOf(officeId, offices).name)}</Headline>;
    case 'drawing':
      return (
        <>
          <Headline>{firstDay.drawing}</Headline>
          <MonthsLoaded left={home.sync.left} own={own} />
        </>
      );
    case 'ready':
      return (
        <>
          <Headline>{firstDay.ready}</Headline>
          <p className="welcome ae-body-lg">{firstDay.from(home.partners.length)}</p>
          {own && <p className="hint ae-body-lg muted">{firstDay.hint}</p>}
          {own && <BringSheet officeId={officeId} />}
        </>
      );
    case 'empty':
      return (
        <>
          <Headline>{firstDay.empty}</Headline>
          {own && <p className="welcome ae-body-lg muted">{firstDay.emptyHint}</p>}
          {own && <BringSheet officeId={officeId} />}
        </>
      );
    case 'late':
      return <Headline>{words.late(says.count)}</Headline>;
    case 'today':
      return <Headline>{words.today(says.count)}</Headline>;
    case 'later':
      return <Headline>{words.later}</Headline>;
    case 'none':
      return (
        <>
          <Headline>{words.none}</Headline>
          {says.quietest?.lastOn && (
            <p className="hint ae-body muted">
              {words.quietest}{' '}
              <Link
                className="link"
                to="/o/$officeId/partners/$partnerId"
                params={{ officeId, partnerId: says.quietest.id }}
              >
                {fullName(placeOf(says.quietest.id, offices))}
              </Link>
              , {since(says.quietest.lastOn, today)}.
            </p>
          )}
        </>
      );
  }
}

const BringSheet = ({ officeId }: { officeId: number }) => (
  <Link
    className="welcome__sheet ae-btn ae-btn--lg ae-btn--secondary ae-body"
    to="/o/$officeId/import"
    params={{ officeId }}
  >
    <FileUp size={20} aria-hidden />
    {firstDay.import}
  </Link>
);
