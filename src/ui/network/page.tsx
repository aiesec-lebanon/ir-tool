import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { canEdit } from '../../shared/access.ts';
import { type FollowUp, type Home, home, me, network } from '../api.ts';
import { firstDay, network as map, problems, spoken, followUps as words } from '../copy.ts';
import { since, useToday } from '../days.ts';
import { Frame, Waiting } from '../frame/Frame.tsx';
import { Headline } from '../frame/Headline.tsx';
import { Segment } from '../frame/Segment.tsx';
import { fullName, placeOf } from '../offices.ts';
import { FollowUps } from './FollowUps.tsx';
import { headline } from './headline.ts';
import { PartnerList } from './PartnerList.tsx';
import { Programmes } from './Programmes.tsx';
import { viewsOf } from './partners.ts';
import type { NetworkSearch } from './search.ts';

export function NetworkPage() {
  const { officeId } = useParams({ from: '/signed-in/o/$officeId' });
  const { data, isError } = useQuery(home(officeId));
  if (data) return <Shown officeId={officeId} home={data} />;
  return <Frame words={isError ? <Headline>{problems.broken.title}</Headline> : <Waiting lines={6} />} />;
}

function Shown({ officeId, home }: { officeId: number; home: Home }) {
  const { held, id } = useSuspenseQuery(me).data;
  const offices = useSuspenseQuery(network).data;
  const { who = 'mine', off = [], sort = 'lastTalked' } = useSearch({ from: '/signed-in/o/$officeId/' });
  const navigate = useNavigate({ from: '/o/$officeId' });
  const change = (search: Partial<NetworkSearch>) =>
    navigate({ search: (old) => ({ ...old, ...search }), replace: true, resetScroll: false });
  const today = useToday();
  const own = canEdit(held, officeId, offices.open);
  const team = !own || who === 'team';
  const shown = home.openFollowUps.filter(({ assigneeId }) => team || assigneeId === id);
  const partners = viewsOf(home.partners, shown, offices, today, off);
  return (
    <Frame
      words={
        <>
          <Says home={home} shown={shown} officeId={officeId} today={today} />
          {own && home.openFollowUps.length > 0 && (
            <div className="whose">
              <Segment
                label={spoken.whose}
                options={{ mine: words.mine, team: words.team }}
                value={who}
                onChange={(next) => change({ who: next === 'team' ? next : undefined })}
              />
            </div>
          )}
          <FollowUps officeId={officeId} followUps={shown} members={home.members} mayTick={own} showWho={team} />
        </>
      }
      picture={
        home.partners.length > 0 && (
          <>
            <div className="toolbar">
              <Programmes off={off} onChange={(next) => change({ off: next.length > 0 ? next : undefined })} />
            </div>
            <div className="listed">
              <PartnerList
                officeId={officeId}
                partners={partners}
                sort={sort}
                onSort={(next) => change({ sort: next === 'lastTalked' ? undefined : next })}
              />
            </div>
          </>
        )
      }
    />
  );
}

function Says(props: { home: Home; shown: FollowUp[]; officeId: number; today: string }) {
  const { home, shown, officeId, today } = props;
  const offices = useSuspenseQuery(network).data;
  const says = headline(home, shown, today);
  switch (says.kind) {
    case 'unused':
      return <Headline>{map.unused(placeOf(officeId, offices).name)}</Headline>;
    case 'drawing':
      return <Headline>{firstDay.drawing}</Headline>;
    case 'ready':
      return <Headline>{firstDay.ready}</Headline>;
    case 'empty':
      return <Headline>{firstDay.empty}</Headline>;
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
