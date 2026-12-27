import { useEffect } from 'react';
import { nav } from '../copy.ts';

// A window that closes gives the focus back by itself, in the next frame.
const A_WINDOW_CLOSES = 100;

export function focusTitle() {
  const title = document.querySelector<HTMLElement>('main h1');
  if (!title) return;
  title.tabIndex = -1;
  title.focus({ preventScroll: true });
}

/** What had the focus is gone: `data-then` names the id that takes it, otherwise the title does. */
export function keepFocus() {
  let last: HTMLElement | null = null;
  let waiting = false;
  const isLost = () => last !== null && !last.isConnected && document.activeElement === document.body;
  const pass = () => {
    waiting = false;
    if (!isLost()) return;
    const then = document.getElementById(last?.closest<HTMLElement>('[data-then]')?.dataset.then ?? '');
    if (then) then.focus();
    else focusTitle();
  };
  document.addEventListener('focusin', ({ target }) => {
    last = target as HTMLElement;
  });
  new MutationObserver(() => {
    if (waiting || !isLost()) return;
    waiting = true;
    setTimeout(pass, A_WINDOW_CLOSES);
  }).observe(document.body, { childList: true, subtree: true });
}

/** What the browser's tab says. */
export function useTitle(page: string, late = 0) {
  useEffect(() => {
    document.title = nav.tabTitle(page.replaceAll('*', ''), late);
    return () => {
      document.title = nav.tabTitle();
    };
  }, [page, late]);
}
