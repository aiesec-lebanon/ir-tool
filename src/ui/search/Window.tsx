import { useSuspenseQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useMemo } from 'react';
import { Dialog, Modal, ModalOverlay } from 'react-aria-components';
import { canPartner } from '../../shared/access.ts';
import { type Home, network } from '../api.ts';
import { nav, network as told, search as words } from '../copy.ts';
import { ago, useToday } from '../days.ts';
import { viewsOf } from '../network/partners.ts';
import { Ring } from '../ring/Ring.tsx';
import { Finder } from './Finder.tsx';
import { entries } from './find.ts';

type Props = { officeId: number; mayEdit: boolean; home: Home; onDone: () => void };

export default function Window({ open, ...props }: Props & { open: boolean }) {
  return (
    <ModalOverlay className="over over--dark" isOpen={open} onOpenChange={props.onDone} isDismissable>
      <Modal className="finder finder--over">
        <Dialog aria-label={nav.search}>
          <Partners {...props} />
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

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
