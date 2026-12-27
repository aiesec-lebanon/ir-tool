import { Link, useSearch } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { partner, bugs as words } from '../copy.ts';
import { ChooseBar } from '../frame/Bar.tsx';
import { Frame } from '../frame/Frame.tsx';
import { useTitle } from '../frame/focus.ts';
import { Headline } from '../frame/Headline.tsx';
import { Report } from './Report.tsx';
import { Reports } from './Reports.tsx';

export function BugsPage() {
  const { from } = useSearch({ from: '/signed-in/bugs' });
  useTitle(words.title);
  return (
    <>
      <ChooseBar />
      <Frame
        words={
          <>
            <Link className="back ae-body-sm" to={from ?? '/'}>
              <ArrowLeft size={16} aria-hidden />
              {partner.back}
            </Link>
            <Headline>{words.title}</Headline>
            <Report page={from} />
          </>
        }
        picture={<Reports />}
      />
    </>
  );
}
