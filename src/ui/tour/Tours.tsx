import { useSuspenseQuery } from '@tanstack/react-query';
import { Outlet, useMatches, useParams } from '@tanstack/react-router';
import { CircleHelp } from 'lucide-react';
import { createContext, lazy, Suspense, use, useCallback, useEffect, useState } from 'react';
import { canEdit } from '../../shared/access.ts';
import { me, network } from '../api.ts';
import { tour as words } from '../copy.ts';
import type { Page } from './steps.ts';

const Overlay = lazy(() => import('./Overlay.tsx'));

const PAGE_OF: Record<string, Page> = {
  '/signed-in/choose': 'choose',
  '/signed-in/bugs': 'bugs',
  '/signed-in/o/$officeId/': 'network',
  '/signed-in/o/$officeId/lcs': 'lcs',
  '/signed-in/o/$officeId/partners/$partnerId': 'partner',
  '/signed-in/o/$officeId/insights': 'insights',
  '/signed-in/o/$officeId/import': 'import',
};

const SEEN = 'tours-seen';
const seen = () => localStorage.getItem(SEEN)?.split(' ') ?? [];

const LOOK_EVERY = 300;
/** Something is open, on its way, or still being drawn. */
const BUSY = '.over, dialog[open], main [aria-busy="true"], main [role="progressbar"]';
const isReady = () => document.querySelector('main h1') !== null && document.querySelector(BUSY) === null;

const Start = createContext<(() => void) | null>(null);
const Touring = createContext(false);
export const useTouring = () => use(Touring);

/** Every page explains itself the first time it is opened, and again from the bar. */
export function Tours() {
  const { held } = useSuspenseQuery(me).data;
  const { open } = useSuspenseQuery(network).data;
  const { officeId } = useParams({ strict: false });
  const page = useMatches({ select: (matches) => PAGE_OF[matches.at(-1)?.routeId ?? ''] });
  const [shown, setShown] = useState<{ page: Page; again: boolean } | null>(null);

  const start = useCallback((page: Page, asked: boolean) => {
    const before = seen();
    setShown({ page, again: !asked && before.length === 0 });
    if (!before.includes(page)) localStorage.setItem(SEEN, [...before, page].join(' '));
  }, []);

  useEffect(() => {
    // A browser that runs by itself, such as in a test, has to ask for it.
    if (!page || navigator.webdriver || seen().includes(page)) return;
    const timer = setInterval(() => {
      if (!isReady()) return;
      clearInterval(timer);
      start(page, false);
    }, LOOK_EVERY);
    return () => clearInterval(timer);
  }, [page, start]);

  return (
    <Start value={page ? () => start(page, true) : null}>
      <Touring value={shown !== null}>
        <Outlet />
      </Touring>
      {shown && shown.page === page && (
        <Suspense>
          <Overlay
            {...shown}
            mayEdit={officeId !== undefined && canEdit(held, officeId, open)}
            onClose={() => setShown(null)}
          />
        </Suspense>
      )}
    </Start>
  );
}

export function TourButton() {
  const start = use(Start);
  if (!start) return null;
  return (
    <button
      type="button"
      className="tour-again ae-btn ae-btn--ghost ae-btn--icon"
      aria-label={words.open}
      onClick={start}
    >
      <CircleHelp size={20} aria-hidden />
    </button>
  );
}
