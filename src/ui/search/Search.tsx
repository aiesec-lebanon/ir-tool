import { useQuery } from '@tanstack/react-query';
import { Search as Glass } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { home } from '../api.ts';
import { nav } from '../copy.ts';

const Window = lazy(() => import('./Window.tsx'));

/** Another window is open already. */
const isBusy = () => document.querySelector('.over, dialog[open]') !== null;

export function Search({ officeId, mayEdit }: { officeId: number; mayEdit: boolean }) {
  const { data } = useQuery(home(officeId));
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey)
        return;
      event.preventDefault();
      if (!isBusy()) setOpen(true);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  return (
    <>
      <button
        type="button"
        className="ae-btn ae-btn--ghost ae-btn--icon"
        aria-label={nav.search}
        aria-keyshortcuts="Control+K Meta+K"
        onClick={() => setOpen(true)}
      >
        <Glass size={20} aria-hidden />
      </button>
      {data && (
        <Suspense>
          <Window {...{ officeId, mayEdit, open }} home={data} onDone={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
