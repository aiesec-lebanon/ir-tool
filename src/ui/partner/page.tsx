import { keepPreviousData, useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { canEdit } from '../../shared/access.ts';
import { type Home, home, me, network, partnership } from '../api.ts';
import { useRemovePartner } from '../changes.ts';
import { log, network as map, problems, partner as words } from '../copy.ts';
import { ago, useToday } from '../days.ts';
import { Frame, Waiting } from '../frame/Frame.tsx';
import { Headline } from '../frame/Headline.tsx';
import { usePhone } from '../frame/media.ts';
import { Question } from '../frame/Question.tsx';
import { viewsOf } from '../network/partners.ts';
import { placeOf } from '../offices.ts';
import { Ring } from '../ring/Ring.tsx';
import { isDrawing } from '../sync.ts';
import { Down } from './Down.tsx';
import { EpsSent } from './EpsSent.tsx';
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
  const phone = usePhone();
  const back = !phone && (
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
  const stands = (
    <>
      <Statuses officeId={officeId} partnerId={partnerId} statuses={view.statuses} mayEdit={mayEdit} />
      {data && !isDrawing(home) && <EpsSent months={data.months} />}
      {mayEdit && data && <Remove {...{ officeId, partnerId, name }} talks={data.total} />}
    </>
  );
  const chain = data && {
    ...{ officeId, home, mayEdit },
    talks: data.communications,
    total: data.total,
    onMore: () => !isPlaceholderData && setLimit(Math.min(limit * 4, MOST)),
  };
  return (
    <Frame
      words={
        <>
          {back}
          <div className="who">
            <Ring statuses={view.statuses} late={view.late} size={phone ? 72 : 88} />
            <div>
              <h1 className="ae-h1">
                <strong>{name}</strong>
              </h1>
              <p className={phone ? 'ae-body-sm muted' : 'ae-body muted'}>
                {country ? `${country}. ${talked}` : talked}
              </p>
            </div>
          </div>
          {!phone && stands}
        </>
      }
      picture={
        <>
          {chain ? (
            phone ? (
              <Down {...chain} />
            ) : (
              <Suspense fallback={<div aria-busy="true" />}>
                <Chain {...chain} />
              </Suspense>
            )
          ) : isError ? (
            <p className="picture__says ae-body muted">{problems.notLoaded}</p>
          ) : (
            <div className="picture__says">
              <Waiting />
            </div>
          )}
          {phone && stands}
        </>
      }
    />
  );
}

function Remove({
  officeId,
  partnerId,
  name,
  talks,
}: {
  officeId: number;
  partnerId: number;
  name: string;
  talks: number;
}) {
  const [asking, setAsking] = useState(false);
  const remove = useRemovePartner(officeId);
  const navigate = useNavigate();
  return (
    <>
      <button type="button" className="remove ae-body-sm muted" onClick={() => setAsking(true)}>
        {words.remove}
      </button>
      <Question
        open={asking}
        title={words.removeTitle(name)}
        why={words.removeWhy(talks)}
        stay={log.keep}
        go={words.remove}
        busy={remove.isPending}
        failed={remove.isError}
        onStay={() => setAsking(false)}
        onGo={() =>
          remove.mutate(partnerId, { onSuccess: () => navigate({ to: '/o/$officeId', params: { officeId } }) })
        }
      />
    </>
  );
}
