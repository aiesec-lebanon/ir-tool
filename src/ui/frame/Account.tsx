import { useSuspenseQuery } from '@tanstack/react-query';
import { lazy, Suspense, useRef, useState } from 'react';
import { Avatar } from '../aiesec/Avatar.tsx';
import { me } from '../api.ts';
import { spoken } from '../copy.ts';
import { Spoken } from './Spoken.tsx';

const AccountMenu = lazy(() => import('./AccountMenu.tsx'));

export function Account(props: { office: string; officeId?: number | undefined }) {
  const { name } = useSuspenseQuery(me).data;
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
        <Spoken says={spoken.account(name)}>
          <Avatar name={name} decorative />
        </Spoken>
      </button>
      <Suspense>
        <AccountMenu {...props} {...{ name, button, open }} onOpen={setOpen} />
      </Suspense>
    </>
  );
}
