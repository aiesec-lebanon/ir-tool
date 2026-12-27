import type { ReactNode } from 'react';

type Props<T extends string> = {
  label: string;
  options: Record<T, ReactNode>;
  /** Null: nobody has chosen yet. */
  value: T | null;
  onChange: (value: T) => void;
};

export function Segment<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset cannot be laid out as a row in every browser
    <div className="segment" role="group" aria-label={label}>
      {(Object.keys(options) as T[]).map((option) => (
        <button
          key={option}
          type="button"
          className="ae-label"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
        >
          {options[option]}
        </button>
      ))}
    </div>
  );
}
