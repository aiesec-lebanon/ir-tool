import { keepPreviousData, useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { Link, useParams } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { canEdit } from '../../shared/access.ts';
import { type Home, home, me, network, partnership } from '../api.ts';
import { network as map, problems, partner as words } from '../copy.ts';
import { ago, useToday } from '../days.ts';
import { Frame, Waiting } from '../frame/Frame.tsx';
import { Headline } from '../frame/Headline.tsx';
import { viewsOf } from '../network/partners.ts';
import { placeOf } from '../offices.ts';
import { Ring } from '../ring/Ring.tsx';
import { Statuses } from './Statuses.tsx';

const Chain = lazy(() => import('./Chain.tsx'));

const FIRST = 12;
const MOST = 1000;

export function PartnerPage() {
  const { officeId, partnerId } = useParams({ from: '/signed-in/o/$officeId/partners/$partnerId' });
  const { data, isError } = useQuery(home(officeId));
  if (data) return <Shown key={partnerId} officeId={officeId} partnerId={partnerId} home={data} />;
  return <Frame words={isError ? <Headline>{problems.broken.title}</Headline> : <Waiting lines={6} />} />;
}

function Shown({ officeId, partnerId, home }: { officeId: number; partnerId: number; home: Home }) {
  const { held } = useSuspenseQuery(me).data;
  const offices = useSuspenseQuery(network).data;
  const today = useToday();
  const [limit, setLimit] = useState(FIRST);
  const mayEdit = canEdit(held, officeId, offices.open);
  const known = home.partners.filter(({ id }) => id === partnerId);
  const [view] = viewsOf(known, home.openFollowUps, offices, today);
  const { data, isError, isPlaceholderData } = useQuery({
    ...partnership(officeId, partnerId, limit),
    enabled: view !== undefined,
    placeholderData: keepPreviousData,
  });
  const { name, country } = placeOf(partnerId, offices);
  const back = (
    <Link className="back ae-body-sm" to="/o/$officeId" params={{ officeId }}>
      <ArrowLeft size={16} aria-hidden />
      {words.back}
    </Link>
  );

  if (!view)
    return (
      <Frame
        words={
          <>
            {back}
            <Headline>{`*${name}*`}</Headline>
            <p className="ae-body muted">{country ? `${country}. ${words.notYet}` : words.notYet}</p>
            {mayEdit && (
              <Link className="ae-btn ae-btn--primary first" to="." search={(old) => ({ ...old, log: '1' })}>
                {words.first}
              </Link>
            )}
          </>
        }
      />
    );

  const talked = view.lastOn ? words.lastTalked(ago(view.lastOn, today)) : map.neverTalked;
  return (
    <Frame
      words={
        <>
          {back}
          <div className="who">
            <Ring statuses={view.statuses} late={view.late} size={88} />
            <div>
              <h1 className="ae-h1">
                <strong>{name}</strong>
              </h1>
              <p className="ae-body muted">{country ? `${country}. ${talked}` : talked}</p>
            </div>
          </div>
          <Statuses officeId={officeId} partnerId={partnerId} statuses={view.statuses} mayEdit={mayEdit} />
        </>
      }
      picture={
        data ? (
          <Suspense>
            <Chain
              {...{ officeId, partnerId, home, mayEdit }}
              talks={data.communications}
              total={data.total}
              onMore={() => !isPlaceholderData && setLimit(Math.min(limit * 4, MOST))}
            />
          </Suspense>
        ) : isError ? (
          <p className="picture__says ae-body muted">{problems.notLoaded}</p>
        ) : (
          <div className="picture__says">
            <Waiting />
          </div>
        )
      }
    />
  );
}
