import type { ReactNode } from 'react';

/** `*word*` is bold, and a word with a hyphen stays on one line. */
export const bold = (text: string): ReactNode[] =>
  text.split(/(\*[^*]+\*|\S+-\S+)/).map((part, i) => {
    const key = `${i}${part}`;
    if (part.startsWith('*')) return <strong key={key}>{part.slice(1, -1)}</strong>;
    return i % 2 ? (
      <span key={key} className="whole">
        {part}
      </span>
    ) : (
      part
    );
  });

export function Headline({ children, size = 'ae-h1' }: { children: string; size?: 'ae-h1' | 'ae-display' }) {
  return <h1 className={size}>{bold(children)}</h1>;
}
