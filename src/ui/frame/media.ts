import { useSyncExternalStore } from 'react';

const media = (query: string) => {
  const list = matchMedia(query);
  const listen = (changed: () => void) => {
    list.addEventListener('change', changed);
    return () => list.removeEventListener('change', changed);
  };
  return () => useSyncExternalStore(listen, () => list.matches);
};

/** Wide enough for words and a picture side by side. The same width stands in `app.css`. */
export const useWide = media('(min-width: 1024px)');
