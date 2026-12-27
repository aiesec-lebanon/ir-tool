import { useMutation } from '@tanstack/react-query';
import { useLocation, useNavigate } from '@tanstack/react-router';
import { Bug, Download, FileUp, LogOut, Moon, Sun } from 'lucide-react';
import { type ReactNode, type RefObject, useState } from 'react';
import { Dialog, Popover } from 'react-aria-components';
import { Avatar } from '../aiesec/Avatar.tsx';
import { useToast } from '../aiesec/Toast.tsx';
import { download, signOut } from '../api.ts';
import { account, spoken } from '../copy.ts';
import { switchTheme, theme } from './theme.ts';

type Props = {
  name: string;
  admin: boolean;
  /** Bug reports nobody has looked at yet. */
  fresh: number;
  office: string;
  officeId?: number | undefined;
  button: RefObject<HTMLButtonElement | null>;
  open: boolean;
  onOpen: (open: boolean) => void;
};

export default function AccountMenu({ button, open, onOpen, ...props }: Props) {
  return (
    <Popover
      className="ae-popover account__card"
      placement="bottom end"
      offset={8}
      triggerRef={button}
      isOpen={open}
      onOpenChange={onOpen}
    >
      <Dialog className="ae-profile-menu__dialog" aria-label={spoken.account(props.name)}>
        <Menu {...props} onDone={() => onOpen(false)} />
      </Dialog>
    </Popover>
  );
}

type MenuProps = Omit<Props, 'button' | 'open' | 'onOpen'> & { onDone: () => void };

function Menu({ name, admin, fresh, office, officeId, onDone }: MenuProps) {
  const [dark, setDark] = useState(theme() === 'dark');
  const navigate = useNavigate();
  const from = useLocation({ select: ({ pathname }) => pathname });
  const toast = useToast();
  const bring = (officeId: number) => {
    onDone();
    navigate({ to: '/o/$officeId/import', params: { officeId } });
  };
  const report = () => {
    onDone();
    if (from !== '/bugs') navigate({ to: '/bugs', search: { from } });
  };
  const take = useMutation({
    mutationFn: (officeId: number) => download(officeId, office),
    onMutate: onDone,
    onError: () => toast.show({ tone: 'danger', title: account.notDownloaded }),
  });
  const change = () => {
    switchTheme();
    setDark(theme() === 'dark');
  };
  return (
    <>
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
        <Item icon={<Bug size={20} />} onPress={report}>
          {admin ? account.bugs(fresh) : account.report}
        </Item>
      </ul>
      <ul className="ae-profile-menu__end">
        <Item icon={<LogOut size={20} />} onPress={signOut}>
          {account.signOut}
        </Item>
      </ul>
    </>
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
