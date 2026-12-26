import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { useState } from 'react';
import { Dialog, Modal, ModalOverlay } from 'react-aria-components';
import { canEdit, canPartner } from '../../shared/access.ts';
import { client, home, me, network, type Partnership, partnership } from '../api.ts';
import { useDelete } from '../changes.ts';
import { log as words } from '../copy.ts';
import { Question } from '../frame/Question.tsx';
import { Conversation } from './Conversation.tsx';
import { draftKey, forget, isKept } from './draft.ts';
import { Reading } from './Reading.tsx';

const ALL = 1000;

export default function LogPanel({ officeId }: { officeId: number }) {
  const search = useSearch({ from: '/signed-in/o/$officeId' });
  const { partnerId } = useParams({ strict: false });
  const { id: personId, held } = useSuspenseQuery(me).data;
  const { all, open } = useSuspenseQuery(network).data;
  const { data } = useQuery(home(officeId));
  const [asking, setAsking] = useState<'leave' | 'delete' | null>(null);
  const remove = useDelete(officeId);
  const navigate = useNavigate();

  const mayEdit = canEdit(held, officeId, open);
  const wanted = search.edit !== undefined || (mayEdit && search.log !== undefined);
  // What was open stays in it while the panel slides out.
  const [shown, setShown] = useState(search);
  if (wanted && shown !== search) setShown(search);

  const talk = useTalk(officeId, partnerId, shown.edit);
  const named = shown.with ?? partnerId;
  const about = named && canPartner(officeId, named, all) ? named : null;
  const key = draftKey(personId, officeId, talk ? `edit-${talk.id}` : about);

  const leave = () => {
    setAsking(null);
    navigate({
      to: '.',
      search: (old) => ({ ...old, log: undefined, with: undefined, edit: undefined }),
      replace: true,
    });
  };
  const close = () => (isKept(key) ? setAsking('leave') : leave());
  const gone = () => {
    forget(key);
    leave();
  };
  return (
    <ModalOverlay
      className="over"
      isOpen={wanted && data !== undefined && (shown.edit === undefined || talk !== undefined)}
      onOpenChange={close}
      isDismissable
      isKeyboardDismissDisabled={asking !== null}
    >
      <Modal className="panel">
        <Dialog className="panel__in" aria-labelledby="log-title">
          {data && mayEdit && (
            <Conversation
              key={key}
              {...{ officeId, about, talk }}
              home={data}
              kept={key}
              onClose={close}
              onSaved={leave}
              onDelete={() => setAsking('delete')}
            />
          )}
          {data && !mayEdit && talk && <Reading officeId={officeId} home={data} talk={talk} onClose={leave} />}
          <Question
            open={asking === 'leave'}
            title={words.leaveTitle}
            stay={words.stay}
            go={words.leave}
            onStay={() => setAsking(null)}
            onGo={gone}
          />
          {talk && (
            <Question
              open={asking === 'delete'}
              title={words.deleteTitle[talk.type]}
              why={words.deleteWhy(talk.followUps.length)}
              stay={words.keep}
              go={words.delete[talk.type]}
              busy={remove.isPending}
              failed={remove.isError}
              onStay={() => setAsking(null)}
              onGo={() => remove.mutate(talk.id, { onSuccess: gone })}
            />
          )}
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

/** From what the page behind already holds. A link to an older one asks for all. */
function useTalk(officeId: number, partnerId: number | undefined, id: number | undefined) {
  const { queryKey } = partnership(officeId, partnerId ?? 0);
  const held = client.getQueriesData<Partnership>({ queryKey }).flatMap(([, data]) => data?.communications ?? []);
  const known = held.find((talk) => talk.id === id);
  const { data } = useQuery({
    ...partnership(officeId, partnerId ?? 0, ALL),
    enabled: id !== undefined && partnerId !== undefined && !known,
  });
  return id === undefined ? undefined : (known ?? data?.communications.find((talk) => talk.id === id));
}
