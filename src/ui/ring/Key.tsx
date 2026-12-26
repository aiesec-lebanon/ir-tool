import { STATUS, spoken } from '../copy.ts';
import { Stroke } from './Stroke.tsx';

const KEY = ['active', 'prospect', 'paused', 'inactive'] as const;

export const Key = ({ inline = false }: { inline?: boolean }) => (
  <ul className={inline ? 'key key--inline ae-caption' : 'key ae-caption'} aria-label={spoken.key}>
    {KEY.map((status) => (
      <li key={status}>
        <Stroke status={status} width={30} />
        {STATUS[status].name}
      </li>
    ))}
  </ul>
);
