import { useNavigate } from '@tanstack/react-router';
import { useToast } from './aiesec/Toast.tsx';
import type { FollowUp } from './api.ts';
import { useFinish } from './changes.ts';
import { followUps as words } from './copy.ts';

/** Marks a follow-up done, or open again. The toast leads on to the panel, or back. */
export function useDone(officeId: number) {
  const finish = useFinish(officeId);
  const toast = useToast();
  const navigate = useNavigate();

  const reopen = (followUp: FollowUp, refused?: () => void) =>
    finish.mutateAsync({ followUp, done: false }).catch(() => {
      toast.show({ tone: 'danger', title: words.failed });
      refused?.();
    });

  /** `back` runs when it is open again after all. */
  const done = (followUp: FollowUp, back?: () => void) => {
    const logIt = () => {
      toast.dismiss(shown);
      navigate({ to: '.', search: (old) => ({ ...old, log: '1', with: followUp.partnerId }) });
    };
    const undo = () => {
      toast.dismiss(shown);
      back?.();
      reopen(followUp, back);
    };
    const shown = toast.show({
      title: (
        <>
          {words.done}{' '}
          <button type="button" className="link" onClick={logIt}>
            {words.logIt}
          </button>
        </>
      ),
      action: { label: words.undo, onClick: undo },
    });
    finish.mutateAsync({ followUp, done: true }).catch(() => {
      toast.dismiss(shown);
      toast.show({ tone: 'danger', title: words.failed });
      back?.();
    });
  };
  return { done, reopen };
}
