import type { ReactNode } from 'react';
import { Button } from '../aiesec/Button.tsx';
import { Modal } from '../aiesec/Modal.tsx';
import { spoken, followUps as words } from '../copy.ts';

type Props = {
  open: boolean;
  title: string;
  why?: string;
  /** The safe answer, and the one that cannot be taken back. */
  stay: string;
  go: string;
  onStay: () => void;
  onGo: () => void;
  busy?: boolean;
  failed?: boolean;
};

export function Question({ open, title, why, stay, go, onStay, onGo, busy = false, failed = false }: Props): ReactNode {
  return (
    <Modal
      open={open}
      onClose={onStay}
      title={title}
      size="sm"
      closeLabel={spoken.close}
      footer={
        <>
          <Button variant="ghost" data-autofocus onClick={onStay}>
            {stay}
          </Button>
          <Button variant="danger" loading={busy} onClick={onGo}>
            {go}
          </Button>
        </>
      }
    >
      {why}
      {failed && (
        <p className="ask__error" role="alert">
          {words.failed}
        </p>
      )}
    </Modal>
  );
}
