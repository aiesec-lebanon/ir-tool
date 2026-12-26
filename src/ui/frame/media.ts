import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';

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

/** Words above, pages at the bottom. The same width stands in `app.css`. */
export const usePhone = media('(max-width: 767.98px)');

/** How much room an element has, now and after every change of the window. */
export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState<{ width: number; height: number }>();
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}
