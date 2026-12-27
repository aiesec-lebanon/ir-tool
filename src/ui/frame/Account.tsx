import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { Download, FileUp, LogOut, Moon, Sun } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Button, Dialog, DialogTrigger, Popover } from 'react-aria-components';
import { Avatar } from '../aiesec/Avatar.tsx';
import { useToast } from '../aiesec/Toast.tsx';
import { download, me, signOut } from '../api.ts';
import { account, spoken } from '../copy.ts';
import { Spoken } from './Spoken.tsx';
import { switchTheme, theme } from './theme.ts';

export function Account({ office, officeId }: { office: string; officeId?: number | undefined }) {
  const { name } = useSuspenseQuery(me).data;
  const [dark, setDark] = useState(theme() === 'dark');
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();
  const bring = (officeId: number) => {
    setOpen(false);
    navigate({ to: '/o/$officeId/import', params: { officeId } });
  };
  const take = useMutation({
    mutationFn: (officeId: number) => download(officeId, office),
    onMutate: () => setOpen(false),
    onError: () => toast.show({ tone: 'danger', title: account.notDownloaded }),
  });
  const change = () => {
    switchTheme();
    setDark(theme() === 'dark');
  };
  return (
    <DialogTrigger
      isOpen={open}
      onOpenChange={(next) => {
        setDark(theme() === 'dark');
        setOpen(next);
      }}
    >
      <Button className="account">
        <Spoken says={spoken.account(name)}>
          <Avatar name={name} decorative />
        </Spoken>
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
            {officeId && (
              <Item icon={<FileUp size={20} />} onPress={() => bring(officeId)}>
                {account.import}
              </Item>
            )}
            {officeId && (
              <Item icon={<Download size={20} />} onPress={() => take.mutate(officeId)}>
                {account.download}
              </Item>
            )}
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
