import { Link } from '@tanstack/react-router';
import { ArrowUpDown } from 'lucide-react';
import { PROGRAMMES, type Programme } from '../../shared/domain.ts';
import { network, PROGRAMME, STATUS, spoken } from '../copy.ts';
import { ago, useToday } from '../days.ts';
import { Ring } from '../ring/Ring.tsx';
import { Stroke } from '../ring/Stroke.tsx';
import { COLUMNS, type Column, lateFirst, type PartnerView, type Sort, sorted } from './partners.ts';

const LABEL: Record<Column, string> = { ...network.columns, ...PROGRAMME };

type Props = { officeId: number; partners: PartnerView[]; sort: Sort; onSort: (sort: Sort) => void };

export function PartnerList({ officeId, partners, sort, onSort }: Props) {
  return (
    <table className="plain-table partners ae-body" data-lcs={partners.some((p) => p.country) || undefined}>
      <caption className="ae-sr-only">{sort === 'lastTalked' ? spoken.list : network.partners}</caption>
      <thead className="ae-label">
        <tr>
          {COLUMNS.map((column) => (
            <Head key={column} column={column} sort={sort} onSort={onSort} />
          ))}
        </tr>
      </thead>
      <tbody>
        {sorted(partners, sort).map((partner) => (
          <Row key={partner.id} officeId={officeId} partner={partner} />
        ))}
      </tbody>
    </table>
  );
}

/** The same partners on a phone. */
export function PartnerRows({ officeId, partners }: Pick<Props, 'officeId' | 'partners'>) {
  const today = useToday();
  return (
    <section>
      <h2 className="ae-h4">{network.partners}</h2>
      <ul>
        {lateFirst(partners).map((partner) => (
          <li key={partner.id}>
            <Link
              className="due partners__who"
              to="/o/$officeId/partners/$partnerId"
              params={{ officeId, partnerId: partner.id }}
            >
              <Ring statuses={partner.statuses} late={partner.late} size={40} />
              <Name of={partner} />
              <span className="ae-body-sm muted">
                {partner.lastOn ? ago(partner.lastOn, today) : network.neverTalked}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const Name = ({ of: { name, country } }: { of: PartnerView }) => (
  <span className="partners__name ae-body" title={country ? `${name}, ${country}` : undefined}>
    {name}
    {country && <small className="muted"> {country}</small>}
  </span>
);

function Head({ column, sort, onSort }: { column: Column } & Pick<Props, 'sort' | 'onSort'>) {
  const [on, back] = [sort === column, sort === `-${column}`];
  // Approved starts with the most, the others with the least.
  const up = column === 'approved' ? back : on;
  return (
    <th
      scope="col"
      className={column === 'approved' ? 'end' : undefined}
      aria-sort={on || back ? (up ? 'ascending' : 'descending') : undefined}
    >
      <button type="button" className="sort" onClick={() => onSort(on ? `-${column}` : column)}>
        {LABEL[column]}
        <ArrowUpDown size={14} aria-hidden />
      </button>
    </th>
  );
}

function Row({ officeId, partner }: { officeId: number; partner: PartnerView }) {
  const today = useToday();
  const { id, statuses, late, lastOn, approved } = partner;
  return (
    <tr data-late={(late ?? 0) > 0 || undefined}>
      <th scope="row">
        <Link className="partners__who" to="/o/$officeId/partners/$partnerId" params={{ officeId, partnerId: id }}>
          <Ring statuses={statuses} late={late} size={32} />
          <Name of={partner} />
        </Link>
      </th>
      {PROGRAMMES.map((programme: Programme) => {
        const status = statuses[programme];
        return (
          <td key={programme}>
            {status && (
              <span className="stands">
                <Stroke status={status} programme={programme} />
                {STATUS[status].name}
              </span>
            )}
          </td>
        );
      })}
      <td>{lastOn ? ago(lastOn, today) : network.neverTalked}</td>
      <td className="end num">{approved}</td>
    </tr>
  );
}
