import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Dialog, Modal, ModalOverlay } from 'react-aria-components';
import { Button } from '../aiesec/Button.tsx';
import { tour as words } from '../copy.ts';
import { type Box, lit, place, type Size } from './place.ts';
import { AGAIN, type Page, type Step, stepsOf } from './steps.ts';

const find = (target: string) =>
  [...document.querySelectorAll(target)].find((element) => element.getClientRects().length > 0);

function bringIntoView(element: Element) {
  const tall = element.getBoundingClientRect().height > innerHeight / 2;
  element.scrollIntoView({ block: tall ? 'start' : 'center', behavior: 'instant' });
}

type Props = { page: Page; mayEdit: boolean; again: boolean; onClose: () => void };
type View = { box: Box; card: Size; screen: Size };

function viewOf(element: Element | undefined, card: HTMLElement | null): View | null {
  if (!element || !card) return null;
  const { top, left, width, height } = element.getBoundingClientRect();
  return {
    box: { top, left, width, height },
    card: { width: card.offsetWidth, height: card.offsetHeight },
    screen: { width: innerWidth, height: innerHeight },
  };
}

export default function Overlay({ page, mayEdit, again, onClose }: Props) {
  const [steps, setSteps] = useState<Step[]>([]);
  const [at, setAt] = useState(0);
  const [view, setView] = useState<View | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const forward = useRef<HTMLButtonElement>(null);
  const step = steps[at];
  const last = at === steps.length - 1;

  // The examples of a tour are on the page only now.
  useLayoutEffect(() => {
    setSteps([...stepsOf(page, mayEdit), ...(again ? [AGAIN] : [])].filter(({ target }) => find(target)));
  }, [page, mayEdit, again]);

  useLayoutEffect(() => {
    const element = step && find(step.target);
    if (!element) return;
    bringIntoView(element);
    forward.current?.focus();
    // The page may still move under the light: a font, an answer, the window.
    let frame = 0;
    let before = '';
    const follow = () => {
      const view = viewOf(find(step.target), card.current);
      const now = JSON.stringify(view);
      if (view && now !== before) setView(view);
      before = now;
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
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
  return (
    <ModalOverlay className="over tour" isOpen onOpenChange={onClose}>
      {view && <div className="tour__light" style={lit(view.box, view.card, view.screen)} />}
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
