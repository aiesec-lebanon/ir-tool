import { useSuspenseQuery } from '@tanstack/react-query';
import { Link, type LinkProps } from '@tanstack/react-router';
import { ChevronDown } from 'lucide-react';
import { canEdit, canView, mcOf } from '../../shared/access.ts';
import { me, network } from '../api.ts';
import { nav, spoken } from '../copy.ts';
import { officeName } from '../offices.ts';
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

export function OfficeBar({ officeId }: { officeId: number }) {
  const { held } = useSuspenseQuery(me).data;
  const offices = useSuspenseQuery(network).data;
  const { to, choose } = useHome(officeId);
  const name = officeName(officeId, offices);
  const params = { officeId };
  return (
    <header className="bar ae-body">
      <Link className="bar__home" {...to}>
        <Mark />
        {name}
        {choose && <ChevronDown size={18} aria-hidden />}
      </Link>
      {!canEdit(held, officeId, offices.open) && <span className="ae-body-sm muted">{nav.viewOnly}</span>}
      <nav aria-label={spoken.main}>
        <Link to="/o/$officeId" params={params} activeOptions={{ exact: true, includeSearch: false }}>
          {nav.network}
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
