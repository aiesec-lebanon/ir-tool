import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { Link, type LinkProps } from '@tanstack/react-router';
import { ChevronDown } from 'lucide-react';
import { useEffect } from 'react';
import { canEdit, canView, mcOf } from '../../shared/access.ts';
import { home, me, network } from '../api.ts';
import { nav, spoken } from '../copy.ts';
import { useToday } from '../days.ts';
import { lateOnes } from '../network/headline.ts';
import { officeName } from '../offices.ts';
import { Search } from '../search/Search.tsx';
import { Account } from './Account.tsx';

const Mark = () => (
  <span className="mark">
    <img src="/brand/aiesec-human-white.svg" alt="" />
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

/** How many of my own follow-ups are late, here and in the browser's tab. */
function useLate(officeId: number, own: boolean) {
  const { id } = useSuspenseQuery(me).data;
  const { data } = useQuery({ ...home(officeId), enabled: own });
  const today = useToday();
  const mine = own ? (data?.openFollowUps.filter(({ assigneeId }) => assigneeId === id) ?? []) : [];
  const late = lateOnes(mine, today).length;
  useEffect(() => {
    document.title = nav.tabTitle(late);
    return () => {
      document.title = nav.tabTitle(0);
    };
  }, [late]);
  return late;
}

export function OfficeBar({ officeId }: { officeId: number }) {
  const { held } = useSuspenseQuery(me).data;
  const offices = useSuspenseQuery(network).data;
  const { to, choose } = useHome(officeId);
  const name = officeName(officeId, offices);
  const own = canEdit(held, officeId, offices.open);
  const late = useLate(officeId, own);
  const params = { officeId };
  return (
    <header className="bar ae-body">
      <Link className="bar__home" {...to}>
        <Mark />
        {name}
        {choose && <ChevronDown size={18} aria-hidden />}
      </Link>
      {!own && <span className="ae-body-sm muted">{nav.viewOnly}</span>}
      <nav aria-label={spoken.main}>
        <Link to="/o/$officeId" params={params} activeOptions={{ exact: true, includeSearch: false }}>
          {nav.network}
          {late > 0 && (
            <span className="count" role="img" aria-label={spoken.lateCount(late)}>
              {late}
            </span>
          )}
        </Link>
        {offices.all.get(officeId)?.type === 'mc' && (
          <Link to="/o/$officeId/lcs" params={params}>
            {nav.lcs}
          </Link>
        )}
        <Link to="/o/$officeId/insights" params={params} activeOptions={{ includeSearch: false }}>
          {nav.insights}
        </Link>
      </nav>
      <div className="bar__end">
        <Search officeId={officeId} mayEdit={own} />
        {own && (
          <Link className="ae-btn ae-btn--primary" to="." search={(old) => ({ ...old, log: '1' })}>
            {nav.log}
          </Link>
        )}
        <Account office={name} />
      </div>
    </header>
  );
}

export function ChooseBar() {
  const { held } = useSuspenseQuery(me).data;
  const offices = useSuspenseQuery(network).data;
  const name = officeName(held[0] ?? 0, offices);
  return (
    <header className="bar ae-body">
      <span className="bar__home">
        <Mark />
        {name}
      </span>
      {!held.some((id) => canEdit(held, id, offices.open)) && <span className="ae-body-sm muted">{nav.viewOnly}</span>}
      <div className="bar__end">
        <Account office={name} />
      </div>
    </header>
  );
}
