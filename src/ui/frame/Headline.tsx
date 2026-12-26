import type { ReactNode } from 'react';

export const bold = (text: string): ReactNode[] =>
  // biome-ignore lint/suspicious/noArrayIndexKey: the parts of a fixed text never move
  text.split('*').map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part));

export function Headline({ children, size = 'ae-h1' }: { children: string; size?: 'ae-h1' | 'ae-display' }) {
  return <h1 className={size}>{bold(children)}</h1>;
}
