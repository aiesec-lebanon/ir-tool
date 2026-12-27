import type { ReactNode } from 'react';

/** Something drawn, and the sentence a screen reader says instead. */
export function Spoken({ says, children }: { says: string; children: ReactNode }) {
  return (
    <>
      <span className="ae-sr-only">{says}</span>
      <span className="drawn" aria-hidden="true">
        {children}
      </span>
    </>
  );
}
