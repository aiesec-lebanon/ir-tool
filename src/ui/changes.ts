import { useMutation } from '@tanstack/react-query';
import type { NewCommunication, Programme, Status } from '../shared/domain.ts';
import { api, ask, client, type FollowUp, type Home, home } from './api.ts';

const office = api.offices[':officeId'];

/** Shows the guess at once. The server's answer replaces it, and a refusal takes it back. */
function useChange<V>(officeId: number, send: (value: V) => Promise<Home>, guess?: (home: Home, value: V) => Home) {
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
    },
    onError: (_error, _value, before) => {
      if (before) client.setQueryData(queryKey, before);
      return client.invalidateQueries({ queryKey });
    },
  });
}

export const useLog = (officeId: number) =>
  useChange(officeId, async (json: NewCommunication) => {
    const answer = await ask(office.communications.$post({ param: { officeId: `${officeId}` }, json }));
    void client.invalidateQueries({ queryKey: ['partnership', officeId, json.partnerId] });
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
