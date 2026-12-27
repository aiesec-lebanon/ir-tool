import type { MouseEvent, ReactNode } from 'react';
import { FieldError, Label, Radio, RadioGroup } from 'react-aria-components';
import type { Field } from './draft.ts';

type AskProps = { field?: Field; label: ReactNode; error?: ReactNode; children: ReactNode };

export const Ask = ({ field, label, error, children }: AskProps) => (
  <div className="ask" data-ask={field}>
    {label}
    <div>
      {children}
      {error}
    </div>
  </div>
);

type ChoiceProps<T extends string> = {
  field?: Field;
  label: string;
  options: [value: T, shown: ReactNode][];
  value: T | null;
  onChange: (value: T) => void;
  error?: string | undefined;
  /** Tells a mouse from the arrow keys. */
  onClickCapture?: (event: MouseEvent) => void;
  children?: ReactNode;
};

export function Choice<T extends string>({
  field,
  label,
  options,
  error,
  onClickCapture,
  children,
  ...rest
}: ChoiceProps<T>) {
  return (
    <RadioGroup
      className="ask"
      data-ask={field}
      value={rest.value}
      onChange={(value) => rest.onChange(value as T)}
      isInvalid={error !== undefined}
    >
      <Label className="ae-label">{label}</Label>
      <div>
        <div className="picks" onClickCapture={onClickCapture}>
          {options.map(([value, shown]) => (
            <Radio key={value} value={value} className="pick ae-body-sm">
              {shown}
            </Radio>
          ))}
          {children}
        </div>
        <FieldError className="ask__error ae-body-sm">{error}</FieldError>
      </div>
    </RadioGroup>
  );
}
