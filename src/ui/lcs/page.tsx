import { useInfiniteQuery, useSuspenseQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { mcOf } from '../../shared/access.ts';
import type { Programme } from '../../shared/domain.ts';
import { network, overview } from '../api.ts';
import { network as map, problems, spoken, followUps as told, lcs as words } from '../copy.ts';
import { dueName, useToday } from '../days.ts';
import { useExample } from '../example.ts';
import { Example } from '../frame/Example.tsx';
import { Frame, Waiting } from '../frame/Frame.tsx';
import { Headline } from '../frame/Headline.tsx';
import { usePhone } from '../frame/media.ts';
import { Spoken } from '../frame/Spoken.tsx';
import { hasTalked } from '../network/headline.ts';
import { Programmes } from '../network/Programmes.tsx';
import { aboutPartner, type PartnerView } from '../network/partners.ts';
import { type Network, placeOf } from '../offices.ts';
import { Key } from '../ring/Key.tsx';
import { Ring } from '../ring/Ring.tsx';
import { type LateOne, lateIn, type Row, rowsOf } from './rows.ts';

const IN_A_CELL = 5;
const LATE_ON_A_PHONE = 3;
const NONE: Programme[] = [];

export function LcsPage() {
  const { officeId } = useParams({ from: '/signed-in/o/$officeId' });
  const { off: hidden = NONE } = useSearch({ from: '/signed-in/o/$officeId/lcs' });
  const navigate = useNavigate({ from: '/o/$officeId/lcs' });
  const offices = useSuspenseQuery(network).data;
  const today = useToday();
  const example = useExample();
  const phone = usePhone();
  const { data, isError, hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = useInfiniteQuery(
    overview(officeId),
  );
  useEffect(() => {
    if (hasNextPage && !isFetching && !isFetchNextPageError) void fetchNextPage();
  }, [hasNextPage, isFetching, isFetchNextPageError, fetchNextPage]);

  const off = phone ? NONE : hidden;
  const answers = useMemo(() => data?.pages.flatMap((page) => page.offices) ?? [], [data]);
  const rows = useMemo(() => rowsOf(answers, offices, today, off), [answers, offices, today, off]);
  if (!data) return <Frame words={isError ? <Headline>{problems.broken.title}</Headline> : <Waiting lines={6} />} />;

  const late = lateIn(answers, offices, today);
  const dueToday = answers.flatMap(({ home }) => home?.openFollowUps.filter(({ dueOn }) => dueOn === today) ?? []);
  const says =
    late.length > 0 ? told.late(late.length) : dueToday.length > 0 ? told.today(dueToday.length) : told.later;
  const rest = isFetchNextPageError ? (
    <p className="ae-body-sm muted">{problems.notLoaded}</p>
  ) : (
    hasNextPage && <Waiting />
  );
  return (
    <Frame
      words={
        <>
          <Headline>{says}</Headline>
          {late.length > 0 ? (
            <Late late={late} offices={offices} few={phone} />
          ) : (
            <Example quiet={answers.some(({ home }) => home && hasTalked(home))}>
              <Late late={lateIn(example.overview, example.offices, today)} offices={example.offices} />
            </Example>
          )}
        </>
      }
      picture={
        phone ? (
          <div className="strips">
            {rows.map((row) => (
              <Strip key={row.id} row={row} />
            ))}
            {rest}
          </div>
        ) : (
          <>
            <div className="toolbar">
              <Programmes
                off={off}
                onChange={(next) =>
                  navigate({
                    search: (old) => ({ ...old, off: next.length > 0 ? next : undefined }),
                    replace: true,
                    resetScroll: false,
                  })
                }
              />
              <Key inline />
            </div>
            <div className="unrolled">
              <Unrolled rows={rows} />
              {rest}
            </div>
          </>
        )
      }
    />
  );
}

function Late({ late, offices, few = false }: { late: LateOne[]; offices: Network; few?: boolean }) {
  const today = useToday();
  const [all, setAll] = useState(false);
  const shown = few && !all ? late.slice(0, LATE_ON_A_PHONE) : late;
  const nameOf = (id: number) => placeOf(id, offices).name;
  return (
    <>
      <ul className="dues">
        {shown.map(({ id, officeId, partnerId, what, dueOn }, index) => (
          <li key={`${officeId}-${id}`} className="due" data-late>
            <Link
              id={`late-${index}`}
              className="due__text"
              to="/o/$officeId/partners/$partnerId"
              params={{ officeId, partnerId }}
            >
              <span className="ae-body">{what}</span>
              <span className="ae-body-sm muted">
                {words.with(nameOf(officeId), nameOf(partnerId))}, <b>{dueName(dueOn, today)}</b>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {shown.length < late.length && (
        <button
          type="button"
          className="link late__all ae-body"
          data-then={`late-${LATE_ON_A_PHONE}`}
          onClick={() => setAll(true)}
        >
          {words.allLate(late.length)}
        </button>
      )}
    </>
  );
}

function Unrolled({ rows }: { rows: Row[] }) {
  const { all } = useSuspenseQuery(network).data;
  const [pointed, setPointed] = useState<number | null>(null);
  const mcOfPartner = (id: number) => mcOf(id, all)?.id ?? id;
  return (
    <table className="offices ae-body">
      <caption className="ae-sr-only">{spoken.lcs}</caption>
      <thead className="ae-caption">
        <tr>
          <th scope="col">{words.lastTalked}</th>
          {map.rings.map((name) => (
            <th key={name} scope="col">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ id, name, state, rings }) => (
          <tr key={id}>
            <th scope="row">
              <Link to="/o/$officeId" params={{ officeId: id }}>
                {name}
                <ChevronRight size={18} aria-hidden />
              </Link>
            </th>
            {state === 'used' ? (
              rings.map((partners, ring) => (
                <td key={map.rings[ring]}>
                  <Cell
                    officeId={id}
                    partners={partners}
                    isDim={(partnerId) => pointed !== null && mcOfPartner(partnerId) !== pointed}
                    onPoint={(partnerId) => setPointed(partnerId && mcOfPartner(partnerId))}
                  />
                </td>
              ))
            ) : (
              <td colSpan={map.rings.length} className="offices__none ae-body-sm muted">
                {state === 'failed' ? problems.notLoaded : words.unused}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

type CellProps = {
  officeId: number;
  partners: PartnerView[];
  isDim: (partnerId: number) => boolean;
  onPoint: (partnerId: number | null) => void;
};

function Cell({ officeId, partners, isDim, onPoint }: CellProps) {
  const today = useToday();
  const more = partners.length - IN_A_CELL;
  if (partners.length === 0) return null;
  return (
    <ul>
      {partners.slice(0, IN_A_CELL).map((partner) => (
        <li key={partner.id}>
          <Link
            className="mate ae-body-sm"
            to="/o/$officeId/partners/$partnerId"
            params={{ officeId, partnerId: partner.id }}
            data-late={(partner.late ?? 0) > 0 || undefined}
            data-dim={isDim(partner.id) || undefined}
            onPointerEnter={() => onPoint(partner.id)}
            onPointerLeave={() => onPoint(null)}
            onFocus={() => onPoint(partner.id)}
            onBlur={() => onPoint(null)}
          >
            <Spoken says={aboutPartner(partner, today)}>
              <Ring statuses={partner.statuses} late={partner.late} size={26} />
              <span>
                {partner.name}
                {partner.country && <small className="ae-caption muted">{partner.country}</small>}
              </span>
            </Spoken>
          </Link>
        </li>
      ))}
      {more > 0 && (
        <li>
          <Link className="mate mate--more ae-body-sm muted" to="/o/$officeId" params={{ officeId }}>
            {words.more(more)}
          </Link>
        </li>
      )}
    </ul>
  );
}

function Strip({ row: { id, name, state, partners } }: { row: Row }) {
  const late = partners.filter((partner) => (partner.late ?? 0) > 0).length;
  return (
    <div className="strip">
      <Link
        to="/o/$officeId"
        params={{ officeId: id }}
        aria-label={late > 0 ? `${name}, ${spoken.lateCount(late)}` : undefined}
      >
        <span className="ae-body">
          {name}
          <ChevronRight size={18} aria-hidden />
        </span>
        {state === 'used' ? (
          <span className="strip__rings" aria-hidden>
            {partners.map((partner) => (
              <Ring key={partner.id} statuses={partner.statuses} late={partner.late} size={26} />
            ))}
          </span>
        ) : (
          <span className="ae-body-sm muted">{state === 'failed' ? problems.notLoaded : words.unused}</span>
        )}
      </Link>
    </div>
  );
}
