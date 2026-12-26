export type Size = { width: number; height: number };
export type Box = Size & { top: number; left: number };

const PHONE = 768;
const EDGE = 12;
/** Between the card and what it speaks about, with the frame around that. */
const GAP = 20;
const within = (n: number, most: number) => Math.min(Math.max(n, EDGE), Math.max(EDGE, most));

const isPhone = ({ width }: Size) => width < PHONE;
/** Where a card at the bottom of a phone begins. */
const lying = (card: Size, screen: Size) => screen.height - card.height - EDGE;

/** What is lit. On a phone it ends above the card, so the card keeps an edge. */
export function lit(box: Box, card: Size, screen: Size): Box {
  const room = lying(card, screen) - GAP - box.top;
  return isPhone(screen) && room > 0 && room < box.height ? { ...box, height: room } : box;
}

export function place(box: Box, card: Size, screen: Size) {
  if (isPhone(screen)) {
    const covers = box.top + Math.min(box.height, card.height / 2) > lying(card, screen) - GAP;
    return { [covers ? 'top' : 'bottom']: EDGE, left: EDGE, right: EDGE };
  }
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
