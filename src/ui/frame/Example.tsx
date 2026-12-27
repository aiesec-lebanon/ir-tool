import type { ReactNode } from 'react';
import { example as words } from '../copy.ts';
import { useTouring } from '../tour/Tours.tsx';

type Props = {
  /** There was something real before, so only a tour shows it. */
  quiet?: boolean;
  children: ReactNode;
};

/** What will stand here one day. Nobody can press it, and a screen reader passes it by. */
export function Example({ quiet = false, children }: Props) {
  const touring = useTouring();
  if (quiet && !touring) return null;
  return (
    <div className="example" inert>
      <p className="example__says ae-label">{words.says}</p>
      {children}
    </div>
  );
}
