import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Dialog, Modal, ModalOverlay } from 'react-aria-components';
import { Button } from '../aiesec/Button.tsx';
import { tour as words } from '../copy.ts';
import { type Box, lit, place, type Size } from './place.ts';
import { AGAIN, type Page, stepsOf } from './steps.ts';

const FRAME = 6;

const find = (target: string) =>
  [...document.querySelectorAll(target)].find((element) => element.getClientRects().length > 0);

function bringIntoView(element: Element) {
  const { top, bottom, height } = element.getBoundingClientRect();
  if (top >= 0 && bottom <= innerHeight) return;
  element.scrollIntoView({ block: height > innerHeight / 2 ? 'start' : 'center', behavior: 'instant' });
}

type Props = { page: Page; mayEdit: boolean; again: boolean; onClose: () => void };
type View = { box: Box; card: Size; screen: Size };

export default function Overlay({ page, mayEdit, again, onClose }: Props) {
  const [steps] = useState(() =>
    [...stepsOf(page, mayEdit), ...(again ? [AGAIN] : [])].filter(({ target }) => find(target)),
  );
  const [at, setAt] = useState(0);
  const [view, setView] = useState<View | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const forward = useRef<HTMLButtonElement>(null);
  const step = steps[at];
  const last = at === steps.length - 1;

  useLayoutEffect(() => {
    const element = step && find(step.target);
    if (!element) return;
    bringIntoView(element);
    const measure = () => {
      const { top, left, width, height } = element.getBoundingClientRect();
      const { offsetWidth, offsetHeight } = card.current ?? { offsetWidth: 0, offsetHeight: 0 };
      setView({
        box: { top, left, width, height },
        card: { width: offsetWidth, height: offsetHeight },
        screen: { width: innerWidth, height: innerHeight },
      });
    };
    measure();
    forward.current?.focus();
    addEventListener('resize', measure);
    addEventListener('scroll', measure, true);
    return () => {
      removeEventListener('resize', measure);
      removeEventListener('scroll', measure, true);
    };
  }, [step]);

  useEffect(() => {
    const onKey = ({ key }: KeyboardEvent) => {
      if (key === 'ArrowRight') setAt((now) => Math.min(now + 1, steps.length - 1));
      if (key === 'ArrowLeft') setAt((now) => Math.max(now - 1, 0));
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [steps.length]);

  if (!step) return null;
  const box = view && lit(view.box, view.card, view.screen);
  return (
    <ModalOverlay className="over tour" isOpen onOpenChange={onClose}>
      {box && (
        <div
          className="tour__light"
          style={{
            top: box.top - FRAME,
            left: box.left - FRAME,
            width: box.width + 2 * FRAME,
            height: box.height + 2 * FRAME,
          }}
        />
      )}
      <Modal ref={card} className="tour__card" style={view ? place(view.box, view.card, view.screen) : {}}>
        <Dialog aria-label={words.open}>
          <div aria-live="polite">
            <p className="ae-label muted">{words.count(at + 1, steps.length)}</p>
            <h2 className="ae-h4">{step.title}</h2>
            <p className="ae-body">{step.body}</p>
          </div>
          <div className="tour__steps">
            {!last && (
              <Button className="tour__skip" variant="ghost" onClick={onClose}>
                {words.skip}
              </Button>
            )}
            {at > 0 && (
              <Button variant="ghost" onClick={() => setAt(at - 1)}>
                {words.back}
              </Button>
            )}
            <Button ref={forward} variant="secondary" onClick={last ? onClose : () => setAt(at + 1)}>
              {last ? words.done : words.next}
            </Button>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
