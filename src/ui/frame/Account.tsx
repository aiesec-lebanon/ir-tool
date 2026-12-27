import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { lazy, Suspense, useRef, useState } from 'react';
import { Avatar } from '../aiesec/Avatar.tsx';
import { bugs, me } from '../api.ts';
import { spoken } from '../copy.ts';
import { Spoken } from './Spoken.tsx';

const AccountMenu = lazy(() => import('./AccountMenu.tsx'));

export function Account(props: { office: string; officeId?: number | undefined }) {
  const { name, admin } = useSuspenseQuery(me).data;
  const reports = useQuery({ ...bugs, enabled: admin }).data ?? [];
  const fresh = admin ? reports.filter(({ status }) => status === 'new').length : 0;
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={button}
        type="button"
        className="account"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Spoken says={fresh > 0 ? spoken.accountWithBugs(name, fresh) : spoken.account(name)}>
          <Avatar name={name} decorative />
          {fresh > 0 && <span className="count">{fresh}</span>}
        </Spoken>
      </button>
      <Suspense>
        <AccountMenu {...props} {...{ name, admin, fresh, button, open }} onOpen={setOpen} />
      </Suspense>
    </>
  );
}
