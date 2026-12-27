import { useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import type { Office } from '../../shared/access.ts';
import { type Home, network } from '../api.ts';
import { lcs, network as map, choose as words } from '../copy.ts';
import { ago, useToday } from '../days.ts';
import { usePhone } from '../frame/media.ts';
import { useOverview } from '../lcs/overview.tsx';
import { lateOnes } from '../network/headline.ts';

/** With one MC to read, its LCs stand here as well. Their names are known at once, the numbers follow. */
export function Below({ mc }: { mc: Office }) {
  const { open } = useSuspenseQuery(network).data;
  const { answers, rest } = useOverview(mc.id);
  const phone = usePhone();
  const homes = new Map(answers?.map(({ id, home }) => [id, home]));
  const its = [...open.values()].filter(({ parentId }) => parentId === mc.id);
  const offices = [mc, ...its.sort((a, b) => a.name.localeCompare(b.name))];
  const { office, partners, late, lastTalked } = words.columns;
  return (
    <div className="below ae-body">
      <h2 className="ae-h4">{words.below(mc.name)}</h2>
      <table>
        <thead className="ae-body-sm">
          <tr>
            <th scope="col">{office}</th>
            <th scope="col" className="end">
              {partners}
            </th>
            <th scope="col" className="end">
              {late}
            </th>
            {!phone && <th scope="col">{lastTalked}</th>}
          </tr>
        </thead>
        <tbody>
          {offices.map(({ id, name }) => (
            <tr key={id}>
              <th scope="row">
                <Link to="/o/$officeId" params={{ officeId: id }}>
                  {name}
                  <ChevronRight size={18} aria-hidden />
                </Link>
              </th>
              <Numbers home={homes.get(id)} phone={phone} />
            </tr>
          ))}
        </tbody>
      </table>
      {rest}
    </div>
  );
}

/** `undefined`: still on its way. `null`: did not answer. */
function Numbers({ home, phone }: { home: Home | null | undefined; phone: boolean }) {
  const today = useToday();
  const columns = phone ? 2 : 3;
  if (!home?.members.length)
    return (
      <td colSpan={columns} className="muted ae-body-sm">
        {home && lcs.unused}
      </td>
    );
  const last = home.partners
    .flatMap(({ lastOn }) => lastOn ?? [])
    .sort()
    .at(-1);
  const late = lateOnes(home.openFollowUps, today).length;
  return (
    <>
      <td className="end num">{home.partners.length}</td>
      <td className="end num">{late > 0 ? <b>{late}</b> : 0}</td>
      {!phone && <td>{last ? ago(last, today) : map.notYet}</td>}
    </>
  );
}
