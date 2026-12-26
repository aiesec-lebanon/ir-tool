import { CornerDownLeft, Plus, Search } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useEffect, useId, useMemo, useRef, useState } from 'react';
import { type Entry, find } from './find.ts';

type Props = {
  label: string;
  none: string;
  among: Entry[];
  /** `alt` is Ctrl or Cmd, held while choosing. */
  onPick: (id: number, alt: boolean) => void;
  ring?: (id: number) => ReactNode;
  says?: (id: number) => string;
};

export function Finder({ label, none, among, onPick, ring, says }: Props) {
  const [text, setText] = useState('');
  const [at, setAt] = useState(0);
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  // A popover is still hidden when `autoFocus` would run.
  useEffect(() => input.current?.focus(), []);
  const found = useMemo(() => find(among, text), [among, text]);
  const chosen = found[at];

  const keys = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step && found.length > 0) {
      const next = (at + step + found.length) % found.length;
      setAt(next);
      document.getElementById(`${id}-${found[next]?.id}`)?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter' && chosen) onPick(chosen.id, event.ctrlKey || event.metaKey);
    else return;
    event.preventDefault();
  };

  return (
    <>
      <div className="finder__in">
        <Search size={22} aria-hidden />
        <input
          ref={input}
          className="ae-body-lg"
          role="combobox"
          aria-label={label}
          aria-expanded={found.length > 0}
          aria-controls={`${id}-list`}
          aria-activedescendant={chosen && `${id}-${chosen.id}`}
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
          placeholder={label}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setAt(0);
          }}
          onKeyDown={keys}
        />
      </div>
      <div className="finder__list ae-body" id={`${id}-list`} role="listbox" aria-label={label}>
        {found.map((entry, index) => (
          // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/useFocusableInteractive: the field above holds the keyboard
          <div
            key={entry.id}
            id={`${id}-${entry.id}`}
            role="option"
            aria-selected={index === at}
            onPointerMove={() => setAt(index)}
            onClick={(event) => onPick(entry.id, event.ctrlKey || event.metaKey)}
          >
            {ring && (ring(entry.id) ?? <NotYet />)}
            <span className="finder__name">
              {entry.group === 0 ? <b>{entry.name}</b> : entry.name}
              {entry.country && <small className="ae-body-sm muted">{entry.country}</small>}
            </span>
            <span className="finder__says muted">
              {says?.(entry.id)}
              {index === at && <CornerDownLeft size={18} aria-hidden />}
            </span>
          </div>
        ))}
      </div>
      <p className="finder__none ae-body muted" role="status">
        {text.trim() && found.length === 0 ? none : ''}
      </p>
    </>
  );
}

const NotYet = () => (
  <span className="finder__plus">
    <Plus size={18} aria-hidden />
  </span>
);
