import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { useState } from 'react';
import { Dialog, Modal, ModalOverlay } from 'react-aria-components';
import { canPartner } from '../../shared/access.ts';
import { Button } from '../aiesec/Button.tsx';
import { Modal as Question } from '../aiesec/Modal.tsx';
import { home, me, network } from '../api.ts';
import { spoken, log as words } from '../copy.ts';
import { Conversation } from './Conversation.tsx';
import { draftKey, forget, isKept } from './draft.ts';

export default function LogPanel({ officeId }: { officeId: number }) {
  const search = useSearch({ from: '/signed-in/o/$officeId' });
  const { partnerId } = useParams({ strict: false });
  const { id: personId } = useSuspenseQuery(me).data;
  const { all } = useSuspenseQuery(network).data;
  const { data } = useQuery(home(officeId));
  const [asking, setAsking] = useState(false);
  const navigate = useNavigate();

  const named = search.with ?? partnerId;
  const about = named && canPartner(officeId, named, all) ? named : null;
  const key = draftKey(personId, officeId, about);
  const leave = () => {
    setAsking(false);
    navigate({ to: '.', search: (old) => ({ ...old, log: undefined, with: undefined }), replace: true });
  };
  const close = () => (isKept(key) ? setAsking(true) : leave());
  const throwAway = () => {
    forget(key);
    leave();
  };
  return (
    <ModalOverlay
      className="over"
      isOpen={search.log !== undefined && data !== undefined}
      onOpenChange={close}
      isDismissable
      isKeyboardDismissDisabled={asking}
    >
      <Modal className="panel">
        <Dialog className="panel__in" aria-labelledby="log-title">
          {data && <Conversation {...{ officeId, about }} home={data} kept={key} onClose={close} onSaved={leave} />}
          <Question
            open={asking}
            onClose={() => setAsking(false)}
            title={words.leaveTitle}
            size="sm"
            closeLabel={spoken.close}
            footer={
              <>
                <Button variant="ghost" data-autofocus onClick={() => setAsking(false)}>
                  {words.stay}
                </Button>
                <Button variant="danger" onClick={throwAway}>
                  {words.leave}
                </Button>
              </>
            }
          />
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
