import { useSuspenseQuery } from '@tanstack/react-query';
import { LogOut, Moon, Sun } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Button, Dialog, DialogTrigger, Popover } from 'react-aria-components';
import { Avatar } from '../aiesec/Avatar.tsx';
import { me, signOut } from '../api.ts';
import { account, spoken } from '../copy.ts';
import { switchTheme, theme } from './theme.ts';

export function Account({ office }: { office: string }) {
  const { name } = useSuspenseQuery(me).data;
  const [dark, setDark] = useState(theme() === 'dark');
  const change = () => {
    switchTheme();
    setDark(theme() === 'dark');
  };
  return (
    <DialogTrigger onOpenChange={() => setDark(theme() === 'dark')}>
      <Button className="account" aria-label={spoken.account(name)}>
        <Avatar name={name} decorative />
      </Button>
      <Popover className="ae-popover account__card" placement="bottom end" offset={8}>
        <Dialog className="ae-profile-menu__dialog" aria-label={spoken.account(name)}>
          <div className="ae-profile-menu__who">
            <Avatar name={name} size="lg" decorative />
            <div className="ae-profile-menu__text">
              <p className="ae-label">{name}</p>
              <p className="ae-body-sm">{office}</p>
            </div>
          </div>
          <ul className="ae-profile-menu__list">
            <Item icon={dark ? <Sun size={20} /> : <Moon size={20} />} onPress={change}>
              {dark ? account.light : account.dark}
            </Item>
          </ul>
          <ul className="ae-profile-menu__end">
            <Item icon={<LogOut size={20} />} onPress={signOut}>
              {account.signOut}
            </Item>
          </ul>
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}

function Item({ icon, onPress, children }: { icon: ReactNode; onPress: () => void; children: string }) {
  return (
    <li>
      <button type="button" className="ae-profile-menu__item ae-body" onClick={onPress}>
        {icon}
        {children}
      </button>
    </li>
  );
}
