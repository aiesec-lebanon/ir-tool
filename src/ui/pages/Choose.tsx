import { useSuspenseQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { useMemo } from 'react';
import { canView, regionOf } from '../../shared/access.ts';
import { me, network } from '../api.ts';
import { choose } from '../copy.ts';
import { ChooseBar } from '../frame/Bar.tsx';
import { Frame } from '../frame/Frame.tsx';
import { useTitle } from '../frame/focus.ts';
import { Headline } from '../frame/Headline.tsx';
import { fullName, placeOf } from '../offices.ts';
import { REGIONS } from '../regions.ts';
import { Finder } from '../search/Finder.tsx';
import { entries } from '../search/find.ts';
import { Below } from './Below.tsx';

export function Choose() {
  const { held } = useSuspenseQuery(me).data;
  const offices = useSuspenseQuery(network).data;
  const { all, open } = offices;
  const navigate = useNavigate();
  useTitle(choose.title);
  const own = held.filter((id) => canView(held, id, open));
  const mcs = [...open.values()]
    .filter((office) => office.type === 'mc' && canView(held, office.id, open))
    .sort((a, b) => a.name.localeCompare(b.name));
  const among = useMemo(() => entries(offices, offices.open, (id) => canView(held, id, offices.open)), [offices, held]);
  const [mc] = mcs;
  const regions = REGIONS.map((id) => ({ id, mcs: mcs.filter((mc) => regionOf(mc.id, all)?.id === id) }));
  return (
    <>
      <ChooseBar />
      <Frame
        words={
          <>
            <Headline>{choose.title}</Headline>
            <div className="finder finder--page">
              <Finder
                label={choose.find}
                none={choose.none}
                among={among}
                onPick={(officeId) => navigate({ to: '/o/$officeId', params: { officeId } })}
              />
            </div>
            {own.length > 0 && (
              <div className="own">
                <h2 className="ae-body-sm muted">{choose.own}</h2>
                <ul className="ae-body">
                  {own.map((id) => (
                    <li key={id}>
                      <Link to="/o/$officeId" params={{ officeId: id }}>
                        {fullName(placeOf(id, offices))}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        }
        picture={
          mc && mcs.length === 1 ? (
            <Below mc={mc} />
          ) : (
            <div className="nations ae-body">
              {regions
                .filter((region) => region.mcs.length > 0)
                .map((region) => (
                  <div key={region.id}>
                    <h2 className="ae-h4">{all.get(region.id)?.name}</h2>
                    <ul>
                      {region.mcs.map((mc) => (
                        <li key={mc.id}>
                          <Link to="/o/$officeId" params={{ officeId: mc.id }}>
                            {mc.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
            </div>
          )
        }
      />
    </>
  );
}
