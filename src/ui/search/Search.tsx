import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { Search as Glass } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Dialog, Modal, ModalOverlay } from 'react-aria-components';
import { canPartner } from '../../shared/access.ts';
import { type Home, home, network } from '../api.ts';
import { nav, network as told, search as words } from '../copy.ts';
import { ago, useToday } from '../days.ts';
import { viewsOf } from '../network/partners.ts';
import { Ring } from '../ring/Ring.tsx';
import { Finder } from './Finder.tsx';
import { entries } from './find.ts';

/** Another window is open already. */
const isBusy = () => document.querySelector('.over, dialog[open]') !== null;

export function Search({ officeId, mayEdit }: { officeId: number; mayEdit: boolean }) {
  const { data } = useQuery(home(officeId));
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey)
        return;
      event.preventDefault();
      if (!isBusy()) setOpen(true);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  return (
    <>
      <button
        type="button"
        className="ae-btn ae-btn--ghost ae-btn--icon"
        aria-label={nav.search}
        aria-keyshortcuts="Control+K Meta+K"
        onClick={() => setOpen(true)}
      >
        <Glass size={20} aria-hidden />
      </button>
      <ModalOverlay
        className="over over--dark"
        isOpen={open && data !== undefined}
        onOpenChange={setOpen}
        isDismissable
      >
        <Modal className="finder finder--over">
          <Dialog aria-label={nav.search}>
            {data && <Partners {...{ officeId, mayEdit }} home={data} onDone={() => setOpen(false)} />}
          </Dialog>
        </Modal>
      </ModalOverlay>
    </>
  );
}

type Props = { officeId: number; mayEdit: boolean; home: Home; onDone: () => void };

function Partners({ officeId, mayEdit, home, onDone }: Props) {
  const offices = useSuspenseQuery(network).data;
  const today = useToday();
  const navigate = useNavigate();
  const views = useMemo(
    () => new Map(viewsOf(home.partners, home.openFollowUps, offices, today).map((view) => [view.id, view])),
    [home, offices, today],
  );
  const among = useMemo(
    () => entries(offices, offices.all, (id) => canPartner(officeId, id, offices.all), [...views.keys()]),
    [offices, officeId, views],
  );
  return (
    <Finder
      label={words.label}
      none={words.none}
      among={among}
      ring={(id) => {
        const view = views.get(id);
        return view && <Ring statuses={view.statuses} late={view.late} size={36} />;
      }}
      says={(id) => {
        const view = views.get(id);
        if (!view) return words.notYet;
        return view.lastOn ? ago(view.lastOn, today) : told.neverTalked;
      }}
      onPick={(id, alt) => {
        onDone();
        if (alt && mayEdit) navigate({ to: '.', search: (old) => ({ ...old, log: '1', with: id }) });
        else navigate({ to: '/o/$officeId/partners/$partnerId', params: { officeId, partnerId: id } });
      }}
    />
  );
}
