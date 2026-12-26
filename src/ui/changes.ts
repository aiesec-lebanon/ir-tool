import { useMutation } from '@tanstack/react-query';
import type { NewCommunication, Programme, Status } from '../shared/domain.ts';
import type { ImportedTalk } from '../shared/import.ts';
import { api, ask, client, type FollowUp, type Home, home, imports } from './api.ts';

const office = api.offices[':officeId'];

/** Shows the guess at once. The server's answer replaces it, and a refusal takes it back. */
function useChange<V, A extends Home>(
  officeId: number,
  send: (value: V) => Promise<A>,
  guess?: (home: Home, value: V) => Home,
) {
  const { queryKey } = home(officeId);
  const mutationKey = ['change', officeId];
  return useMutation({
    mutationKey,
    scope: { id: `change-${officeId}` },
    networkMode: 'always',
    mutationFn: send,
    onMutate: async (value: V) => {
      await client.cancelQueries({ queryKey });
      const before = client.getQueryData(queryKey);
      if (before && guess) client.setQueryData(queryKey, guess(before, value));
      return before;
    },
    onSuccess: (answer) => {
      // An older answer would undo what was pressed after it.
      if (client.isMutating({ mutationKey }) === 1) client.setQueryData(queryKey, answer);
      void client.invalidateQueries({ queryKey: ['overview'] });
      void client.invalidateQueries({ queryKey: ['insights', officeId] });
    },
    onError: (_error, _value, before) => {
      if (before) client.setQueryData(queryKey, before);
      return client.invalidateQueries({ queryKey });
    },
  });
}

/** For what the partner page shows besides `home`. */
async function refreshed<A extends Home>(officeId: number, answer: Promise<A>) {
  const home = await answer;
  void client.invalidateQueries({ queryKey: ['partnership', officeId] });
  return home;
}

/** A new conversation, or a changed one when it has an id. */
export const useSave = (officeId: number, id?: number) =>
  useChange(officeId, (json: NewCommunication) =>
    refreshed(
      officeId,
      id === undefined
        ? ask(office.communications.$post({ param: { officeId: `${officeId}` }, json }))
        : ask(office.communications[':id'].$patch({ param: { officeId: `${officeId}`, id: `${id}` }, json })),
    ),
  );

export const useDelete = (officeId: number) =>
  useChange(officeId, (id: number) =>
    refreshed(officeId, ask(office.communications[':id'].$delete({ param: { officeId: `${officeId}`, id: `${id}` } }))),
  );

const whole = async <A extends Home>(officeId: number, answer: Promise<A>) => {
  const home = await refreshed(officeId, answer);
  void client.invalidateQueries({ queryKey: imports(officeId).queryKey });
  return home;
};
export const useImport = (officeId: number) =>
  useChange(officeId, (talks: ImportedTalk[]) =>
    whole(officeId, ask(office.imports.$post({ param: { officeId: `${officeId}` }, json: { talks } }))),
  );
export const useTakeBack = (officeId: number) =>
  useChange(officeId, (id: number) =>
    whole(officeId, ask(office.imports[':id'].$delete({ param: { officeId: `${officeId}`, id: `${id}` } }))),
  );

export const useRemovePartner = (officeId: number) =>
  useChange(officeId, async (partnerId: number) => {
    const param = { officeId: `${officeId}`, partnerId: `${partnerId}` };
    const answer = await ask(office.partners[':partnerId'].$delete({ param }));
    client.removeQueries({ queryKey: ['partnership', officeId, partnerId] });
    return answer;
  });

type Standing = { partnerId: number; programme: Programme; status: Status | null };
export const useSetStatus = (officeId: number) =>
  useChange(
    officeId,
    ({ partnerId, programme, status }: Standing) =>
      ask(
        office.partners[':partnerId'].programmes[':programme'].$put({
          param: { officeId: `${officeId}`, partnerId: `${partnerId}`, programme },
          json: { status },
        }),
      ),
    (before, { partnerId, programme, status }) => ({
      ...before,
      partners: before.partners.map((partner) =>
        partner.id === partnerId ? { ...partner, [programme]: status } : partner,
      ),
    }),
  );

export const useFinish = (officeId: number) =>
  useChange(
    officeId,
    ({ followUp, done }: { followUp: FollowUp; done: boolean }) =>
      ask(
        office['follow-ups'][':id'].$patch({
          param: { officeId: `${officeId}`, id: `${followUp.id}` },
          json: { done },
        }),
      ),
    (before, { followUp, done }) => {
      const others = before.openFollowUps.filter(({ id }) => id !== followUp.id);
      const openFollowUps = done
        ? others
        : [...others, followUp].sort((a, b) => a.dueOn.localeCompare(b.dueOn) || a.id - b.id);
      return { ...before, openFollowUps };
    },
  );
