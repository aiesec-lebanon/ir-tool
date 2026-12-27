export type Size = { width: number; height: number };
export type Box = Size & { top: number; left: number };

const PHONE = 768;
const EDGE = 12;
const FRAME = 6;
const LINE = 2;
/** Between the card and what it speaks about, with the frame around that. */
const GAP = 20;
const within = (n: number, most: number) => Math.min(Math.max(n, EDGE), Math.max(EDGE, most));

const isPhone = ({ width }: Size) => width < PHONE;
/** Where a card at the bottom of a phone begins. */
const lying = (card: Size, screen: Size) => screen.height - card.height - EDGE;

/** There it would cover what it speaks about. */
const goesOnTop = (box: Box, card: Size, screen: Size) =>
  box.top + Math.min(box.height, card.height / 2) > lying(card, screen) - GAP;

/** The frame around a part, or around as much of it as the screen shows. On a phone it leaves the card alone. */
export function lit(box: Box, card: Size, screen: Size): Box {
  const clear = EDGE + card.height + GAP - FRAME;
  const [head, foot] = !isPhone(screen) ? [LINE, LINE] : goesOnTop(box, card, screen) ? [clear, LINE] : [LINE, clear];
  const top = Math.max(box.top - FRAME, head);
  const left = Math.max(box.left - FRAME, LINE);
  const width = Math.min(box.left + box.width + FRAME, screen.width - LINE) - left;
  const height = Math.min(box.top + box.height + FRAME, screen.height - foot) - top;
  return { top, left, width, height };
}

export function place(box: Box, card: Size, screen: Size) {
  if (isPhone(screen)) return { [goesOnTop(box, card, screen) ? 'top' : 'bottom']: EDGE, left: EDGE, right: EDGE };
  const [right, foot] = [screen.width - card.width - EDGE, screen.height - card.height - EDGE];
  const middle = within(box.left + (box.width - card.width) / 2, right);
  const under = box.top + box.height + GAP;
  if (under <= foot) return { top: under, left: middle };
  const over = box.top - GAP - card.height;
  if (over >= EDGE) return { top: over, left: middle };
  const top = within(box.top, foot);
  const after = box.left + box.width + GAP;
  if (after <= right) return { top, left: after };
  const before = box.left - GAP - card.width;
  return before >= EDGE ? { top, left: before } : { top: foot, left: middle };
}
