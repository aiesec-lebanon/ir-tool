import { WifiOff } from 'lucide-react';
import type { Home } from '../api.ts';
import { sync as words } from '../copy.ts';
import { staleSince } from '../sync.ts';

/** Only when EXPA did not answer for a night. */
export function Stale({ sync }: Pick<Home, 'sync'>) {
  const day = staleSince(sync);
  const says = day ? words.stale(day) : sync.failed && sync.lastOkAt === null && words.silent;
  if (!says) return null;
  return (
    <p className="stale ae-body">
      <WifiOff size={20} aria-hidden />
      {says}
    </p>
  );
}
