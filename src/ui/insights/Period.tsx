import { ChevronDown } from 'lucide-react';
import { Button, ListBox, ListBoxItem, Popover, Select } from 'react-aria-components';
import { PERIODS } from '../../shared/exchange.ts';
import { spoken, insights as words } from '../copy.ts';
import { bold } from '../frame/Headline.tsx';

export type Months = (typeof PERIODS)[number];
const isPeriod = (key: unknown): key is Months => PERIODS.some((months) => months === key);
const plain = (months: Months) => words.period[months].replaceAll('*', '');

/** The headline is also what changes it. */
export function Period({ months, onChange }: { months: Months; onChange: (months: Months) => void }) {
  return (
    <h1 className="ae-h1">
      <Select
        className="period"
        aria-label={spoken.period}
        value={months}
        onChange={(key) => isPeriod(key) && onChange(key)}
      >
        <Button aria-label={spoken.change(plain(months))}>
          <span>{bold(words.period[months])}</span>
          <ChevronDown size={28} aria-hidden />
        </Button>
        <Popover className="ae-popover" placement="bottom start" offset={4}>
          <ListBox className="ae-listbox">
            {PERIODS.map((each) => (
              <ListBoxItem key={each} id={each} textValue={plain(each)} className="ae-option ae-body">
                {plain(each)}
              </ListBoxItem>
            ))}
          </ListBox>
        </Popover>
      </Select>
    </h1>
  );
}
