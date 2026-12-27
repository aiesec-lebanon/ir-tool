import { describe, expect, it } from 'vitest';
import { lit, place } from '../../src/ui/tour/place.ts';
import { PAGES, stepsOf } from '../../src/ui/tour/steps.ts';

const card = { width: 360, height: 200 };
const screen = { width: 1440, height: 900 };

describe('the steps of a tour', () => {
  it('start at the headline and point at each part once', () => {
    for (const page of PAGES) {
      for (const mayEdit of [true, false]) {
        const targets = stepsOf(page, mayEdit).map(({ target }) => target);
        if (page === 'import' && !mayEdit) continue;
        expect(targets[0], page).toMatch(/h1/);
        expect(new Set(targets).size, page).toBe(targets.length);
        expect(targets.length, page).toBeLessThanOrEqual(8);
      }
    }
  });

  it('say nothing about changing to someone who may only read', () => {
    const told = PAGES.flatMap((page) => stepsOf(page, false)).map(({ title, body }) => `${title} ${body}`);
    expect(told.filter((text) => /\b(tick|log|import|change it|press it)\b/i.test(text))).toEqual([]);
    const mine = PAGES.flatMap((page) => stepsOf(page, true)).map(({ title }) => title);
    expect(mine).toContain('Log a conversation');
  });

  it('are short', () => {
    const steps = PAGES.flatMap((page) => [...stepsOf(page, true), ...stepsOf(page, false)]);
    expect(steps.filter(({ title, body }) => title.length > 32 || body.length > 150)).toEqual([]);
  });
});

describe('the card', () => {
  const at = (left: number, top: number, width: number, height: number) =>
    place({ left, top, width, height }, card, screen);

  it('stands under what it speaks about, and stays on the screen', () => {
    expect(at(600, 100, 200, 40)).toEqual({ top: 160, left: 520 });
    expect(at(1390, 10, 36, 36)).toEqual({ top: 66, left: 1068 });
  });
  it('moves above, beside, or to the foot when there is no room', () => {
    expect(at(600, 800, 200, 40)).toEqual({ top: 580, left: 520 });
    expect(at(408, 64, 1032, 836)).toEqual({ top: 64, left: 28 });
    expect(at(0, 64, 408, 836)).toEqual({ top: 64, left: 428 });
    expect(at(0, 0, 1440, 900)).toEqual({ top: 688, left: 540 });
  });
  it('lies at the bottom of a phone, or at the top when that would cover it', () => {
    const phone = { width: 390, height: 844 };
    expect(place({ left: 16, top: 80, width: 300, height: 60 }, card, phone)).toEqual({
      bottom: 12,
      left: 12,
      right: 12,
    });
    expect(place({ left: 280, top: 770, width: 90, height: 48 }, card, phone)).toEqual({
      top: 12,
      left: 12,
      right: 12,
    });
  });
});

describe('the light', () => {
  const phone = { width: 390, height: 844 };

  it('frames the whole part', () => {
    expect(lit({ left: 600, top: 100, width: 200, height: 40 }, card, screen)).toEqual({
      left: 594,
      top: 94,
      width: 212,
      height: 52,
    });
  });
  it('ends where the screen ends', () => {
    expect(lit({ left: 408, top: 64, width: 1200, height: 2000 }, card, screen)).toEqual({
      left: 402,
      top: 58,
      width: 1036,
      height: 840,
    });
  });
  it('leaves the card of a phone alone, below and above', () => {
    expect(lit({ left: 0, top: 100, width: 390, height: 2000 }, card, phone)).toMatchObject({ top: 94, height: 524 });
    expect(lit({ left: 16, top: 580, width: 358, height: 100 }, card, phone)).toMatchObject({ top: 574, height: 112 });
    expect(lit({ left: 0, top: 150, width: 390, height: 60 }, card, { width: 390, height: 400 }).top).toBe(226);
  });
});
