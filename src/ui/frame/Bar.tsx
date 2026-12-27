import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { Link, type LinkProps, useLocation, useParams } from '@tanstack/react-router';
import { ArrowLeft, Building2, ChartScatter, ChevronDown, Orbit } from 'lucide-react';
import { canEdit, canView, mcOf } from '../../shared/access.ts';
import { home, me, network } from '../api.ts';
import { account, nav, spoken } from '../copy.ts';
import { useToday } from '../days.ts';
import { lateOnes } from '../network/headline.ts';
import { officeName, placeOf } from '../offices.ts';
import { Search } from '../search/Search.tsx';
import { TourButton } from '../tour/Tours.tsx';
import { Account } from './Account.tsx';
import { focusTitle, useTitle } from './focus.ts';
import { usePhone } from './media.ts';

const Mark = ({ alt = '' }: { alt?: string }) => (
  <span className="mark">
    <img src="/brand/aiesec-human-white.svg" alt={alt} />
  </span>
);

/** An office you only read leads back to where you chose it. */
function useHome(officeId: number): { to: LinkProps; choose: boolean } {
  const { held } = useSuspenseQuery(me).data;
  const { all, open } = useSuspenseQuery(network).data;
  const mc = mcOf(officeId, all);
  const own = canEdit(held, officeId, open);
  if (!own && mc && mc.id !== officeId && canView(held, mc.id, open))
    return { to: { to: '/o/$officeId/lcs', params: { officeId: mc.id } }, choose: true };
  if (!own || held.length > 1) return { to: { to: '/choose' }, choose: true };
  return { to: { to: '/o/$officeId', params: { officeId } }, choose: false };
}

/** There the blue button is the one that imports. */
const useImporting = () => useLocation({ select: ({ pathname }) => pathname.endsWith('/import') });

const PAGE: Record<string, string> = { lcs: nav.lcs, insights: nav.insights, import: account.import };
function usePageName() {
  const { partnerId } = useParams({ strict: false });
  const offices = useSuspenseQuery(network).data;
  const page = useLocation({ select: ({ pathname }) => PAGE[pathname.split('/')[3] ?? ''] });
  return partnerId ? placeOf(partnerId, offices).name : (page ?? nav.network);
}

/** How many of my own follow-ups are late, here and in the browser's tab. */
function useLate(officeId: number, own: boolean) {
  const { id } = useSuspenseQuery(me).data;
  const { data } = useQuery({ ...home(officeId), enabled: own });
  const today = useToday();
  const mine = own ? (data?.openFollowUps.filter(({ assigneeId }) => assigneeId === id) ?? []) : [];
  const late = lateOnes(mine, today).length;
  useTitle(usePageName(), late);
  return late;
}

export function OfficeBar({ officeId }: { officeId: number }) {
  const { held } = useSuspenseQuery(me).data;
  const offices = useSuspenseQuery(network).data;
  const { to, choose } = useHome(officeId);
  const name = officeName(officeId, offices);
  const own = canEdit(held, officeId, offices.open);
  const late = useLate(officeId, own);
  const phone = usePhone();
  const { partnerId } = useParams({ strict: false });
  const importing = useImporting();
  if (phone && partnerId)
    return (
      <header className="bar ae-body-sm">
        <Link
          className="ae-btn ae-btn--ghost ae-btn--icon bar__back"
          to="/o/$officeId"
          params={{ officeId }}
          aria-label={nav.network}
        >
          <ArrowLeft size={22} aria-hidden />
        </Link>
        {!own && <span className="muted">{name}</span>}
        <div className="bar__end">
          <TourButton />
        </div>
      </header>
    );
  return (
    <header className="bar ae-body">
      <button type="button" className="skip ae-btn ae-btn--primary" onClick={focusTitle}>
        {nav.skip}
      </button>
      <div className="bar__who">
        <Link className="bar__home" {...to}>
          {phone && !choose ? (
            <Mark alt={name} />
          ) : (
            <>
              <Mark />
              <span className="bar__name">{name}</span>
              {choose && <ChevronDown size={18} aria-hidden />}
            </>
          )}
        </Link>
        {!own && <span className="ae-body-sm muted">{nav.viewOnly}</span>}
      </div>
      {!phone && (
        <nav aria-label={spoken.main}>
          <Pages officeId={officeId} late={late} />
        </nav>
      )}
      <div className="bar__end">
        <Search officeId={officeId} mayEdit={own} />
        <TourButton />
        {own && !phone && !importing && (
          <Link className="ae-btn ae-btn--primary" to="." search={(old) => ({ ...old, log: '1' })}>
            {nav.log}
          </Link>
        )}
        <Account office={name} officeId={own ? officeId : undefined} />
      </div>
    </header>
  );
}

/** The same pages at the bottom of a phone, with Log under the thumb. */
export function BottomBar({ officeId }: { officeId: number }) {
  const { held } = useSuspenseQuery(me).data;
  const { open } = useSuspenseQuery(network).data;
  const importing = useImporting();
  if (!usePhone()) return null;
  return (
    <nav className="tabs ae-caption" aria-label={spoken.main}>
      <Pages officeId={officeId} signs />
      {canEdit(held, officeId, open) && !importing && (
        <Link
          className="ae-btn ae-btn--primary ae-btn--lg ae-body"
          to="."
          search={(old) => ({ ...old, log: '1' })}
          aria-label={nav.log}
        >
          {nav.logShort}
        </Link>
      )}
    </nav>
  );
}

function Pages({ officeId, late = 0, signs = false }: { officeId: number; late?: number; signs?: boolean }) {
  const { all } = useSuspenseQuery(network).data;
  const { partnerId } = useParams({ strict: false });
  const params = { officeId };
  return (
    <>
      <Link
        to="/o/$officeId"
        params={params}
        activeOptions={{ exact: true, includeSearch: false }}
        aria-current={(signs && partnerId !== undefined) || undefined}
      >
        {signs && <Orbit size={22} aria-hidden />}
        {nav.network}
        {late > 0 && (
          <span className="count" role="img" aria-label={spoken.lateCount(late)}>
            {late}
          </span>
        )}
      </Link>
      {all.get(officeId)?.type === 'mc' && (
        <Link to="/o/$officeId/lcs" params={params} activeOptions={{ includeSearch: false }}>
          {signs && <Building2 size={22} aria-hidden />}
          {nav.lcs}
        </Link>
      )}
      <Link to="/o/$officeId/insights" params={params} activeOptions={{ includeSearch: false }}>
        {signs && <ChartScatter size={22} aria-hidden />}
        {nav.insights}
      </Link>
    </>
  );
}

export function ChooseBar() {
  const { held } = useSuspenseQuery(me).data;
  const offices = useSuspenseQuery(network).data;
  const name = officeName(held[0] ?? 0, offices);
  return (
    <header className="bar ae-body">
      <div className="bar__who">
        <span className="bar__home">
          <Mark />
          <span className="bar__name">{name}</span>
        </span>
        {!held.some((id) => canEdit(held, id, offices.open)) && (
          <span className="ae-body-sm muted">{nav.viewOnly}</span>
        )}
      </div>
      <div className="bar__end">
        <TourButton />
        <Account office={name} />
      </div>
    </header>
  );
}
