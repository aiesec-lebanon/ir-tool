import { ChevronDown } from 'lucide-react';
import { Button, ListBox, ListBoxItem, Popover, Select } from 'react-aria-components';
import { PROGRAMMES, type Programme, STATUSES, type Status } from '../../shared/domain.ts';
import { useToast } from '../aiesec/Toast.tsx';
import { useSetStatus } from '../changes.ts';
import { PROGRAMME, STATUS, spoken, followUps as told, partner as words } from '../copy.ts';
import type { Statuses as Known } from '../ring/Ring.tsx';
import { Stroke } from '../ring/Stroke.tsx';

const NONE = 'none';
const isStatus = (key: unknown): key is Status => STATUSES.some((status) => status === key);

type Props = { officeId: number; partnerId: number; statuses: Known; mayEdit: boolean };

export function Statuses({ officeId, partnerId, statuses, mayEdit }: Props) {
  const setStatus = useSetStatus(officeId);
  const toast = useToast();
  const change = (programme: Programme, key: unknown) =>
    setStatus
      .mutateAsync({ partnerId, programme, status: isStatus(key) ? key : null })
      .catch(() => toast.show({ tone: 'danger', title: told.failed }));
  return (
    <ul className="rows ae-body">
      {PROGRAMMES.map((programme) => {
        const status = statuses[programme];
        const says = (
          <>
            {status && <Stroke status={status} programme={programme} width={34} />}
            {status ? STATUS[status].name : <span className="muted">{words.noStatus}</span>}
          </>
        );
        return (
          <li key={programme}>
            <i className="swatch" data-programme={programme} />
            {PROGRAMME[programme]}
            {mayEdit ? (
              <Select
                className="status"
                aria-label={PROGRAMME[programme]}
                value={status ?? NONE}
                onChange={(key) => change(programme, key)}
              >
                <Button
                  className="status__now"
                  aria-label={spoken.change(
                    `${PROGRAMME[programme]}: ${status ? STATUS[status].name : words.noStatus}`,
                  )}
                >
                  {says}
                  <ChevronDown size={18} aria-hidden />
                </Button>
                <Popover className="ae-popover stages" placement="bottom end" offset={4}>
                  <ListBox className="ae-listbox">
                    {STATUSES.map((stage) => (
                      <ListBoxItem
                        key={stage}
                        id={stage}
                        textValue={STATUS[stage].name}
                        className="ae-option ae-body stage"
                      >
                        <Stroke status={stage} programme={programme} width={34} />
                        <span>
                          {STATUS[stage].name}
                          <small className="ae-body-sm muted">{STATUS[stage].means}</small>
                        </span>
                      </ListBoxItem>
                    ))}
                    <ListBoxItem id={NONE} textValue={words.noStatus} className="ae-option ae-body stage">
                      <span />
                      <span>{words.noStatus}</span>
                    </ListBoxItem>
                  </ListBox>
                </Popover>
              </Select>
            ) : (
              <span className="status status__now">{says}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
