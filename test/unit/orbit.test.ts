import { describe, expect, it } from 'vitest';
import { LABEL_ANGLE, type OrbitPartner, orbit, ringOf } from '../../src/ui/network/orbit.ts';

const TODAY = '2026-12-26';
const REGIONS = [1629, 1630, 1632, 1627];
const LAST = ['2026-12-24', '2026-12-10', '2026-10-15', '2026-02-01', null];

const make = (n: number, last: (i: number) => string | null, country: string | null = null): OrbitPartner[] =>
  Array.from({ length: n }, (_, i) => ({
    id: i + 1,
    name: `MC ${String(i).padStart(3, '0')}`,
    country,
    regionId: REGIONS[(i * 7) % 4] ?? 0,
    lastOn: last(i),
  }));

const closest = (nodes: { x: number; y: number }[]) => {
  let min = Number.POSITIVE_INFINITY;
  for (const [i, a] of nodes.entries())
    for (const b of nodes.slice(i + 1)) min = Math.min(min, Math.hypot(a.x - b.x, a.y - b.y));
  return min;
};

describe('ringOf', () => {
  it.each([
    ['2026-12-26', 0],
    ['2026-12-19', 0],
    ['2026-12-18', 1],
    ['2026-11-26', 1],
    ['2026-11-25', 2],
    ['2026-09-27', 2],
    ['2026-09-26', 3],
    [null, 3],
  ])('%s is ring %i', (lastOn, ring) => expect(ringOf(lastOn, TODAY)).toBe(ring));
});

describe('orbit', () => {
  it.each([1, 2, 5, 12, 28, 40, 60, 110])('keeps %i partners from touching', (n) => {
    for (const last of [(i: number) => LAST[i % 5] ?? null, () => null, () => TODAY]) {
      const { nodes } = orbit(make(n, last), REGIONS, TODAY);
      expect(nodes).toHaveLength(n);
      if (n > 1) expect(closest(nodes)).toBeGreaterThan(64);
    }
  });
  it('keeps partners off the names of the rings', () => {
    for (const country of [null, 'Egypt'])
      for (let n = 1; n <= 110; n++) {
        const { nodes, radii } = orbit(
          make(n, () => null, country),
          REGIONS,
          TODAY,
        );
        const name = { x: Math.cos(LABEL_ANGLE) * (radii[3] ?? 0), y: Math.sin(LABEL_ANGLE) * (radii[3] ?? 0) };
        for (const node of nodes) expect(Math.hypot(node.x - name.x, node.y - name.y)).toBeGreaterThan(60);
      }
  });
  it('fits 40 partners in the 836 pixels left on a 900 pixel screen', () => {
    const { radii } = orbit(
      make(40, (i) => LAST[i % 5] ?? null),
      REGIONS,
      TODAY,
    );
    expect((radii.at(-1) ?? 0) * 2 + 140).toBeLessThanOrEqual(836);
  });
  it.each([1, 5, 12, 25, 40])('gives %i LCs room for a second line', (n) => {
    for (const last of [(i: number) => LAST[i % 5] ?? null, () => null, () => TODAY]) {
      const { nodes } = orbit(make(n, last, 'Egypt'), REGIONS, TODAY);
      if (n > 1) expect(closest(nodes)).toBeGreaterThan(80);
    }
  });
  it('stands an MC and its LCs together', () => {
    const at = (id: number, name: string, country: string | null) => ({
      id,
      name,
      country,
      regionId: 1632,
      lastOn: null,
    });
    const partners = [
      at(1, 'Tunisia', null),
      at(2, 'Alexandria', 'Egypt'),
      at(3, 'Sfax', 'Tunisia'),
      at(4, 'Egypt', null),
      at(5, 'Accra', 'Ghana'),
      at(6, 'Cairo', 'Egypt'),
    ];
    const { nodes } = orbit(partners, REGIONS, TODAY);
    const from = LABEL_ANGLE;
    const turn = (n: { x: number; y: number }) => (Math.atan2(n.y, n.x) - from + Math.PI * 4) % (Math.PI * 2);
    expect([...nodes].sort((a, b) => turn(a) - turn(b)).map((n) => n.id)).toEqual([4, 2, 6, 5, 1, 3]);
  });
  it.each([
    [24, null, () => null],
    [60, null, () => null],
    [12, 'Egypt', () => null],
    [25, 'Egypt', () => null],
    [25, 'Egypt', (i: number) => LAST[i % 5] ?? null],
  ])('keeps the names of %i partners readable (LCs in: %s)', (n, country, last) => {
    const { outer } = orbit(make(n, last, country), REGIONS, TODAY);
    const zoom = Math.min(1, 836 / (outer * 2 + (country ? 170 : 140)));
    expect(14 * zoom).toBeGreaterThan(11);
  });
  it.each([7, 28, 60])('keeps ring names clear with %i partners', (n) => {
    const { nodes, radii } = orbit(
      make(n, (i) => LAST[i % 5] ?? null),
      REGIONS,
      TODAY,
    );
    for (const node of nodes) {
      const r = radii[node.ring] ?? 0;
      expect(Math.hypot(node.x - Math.cos(LABEL_ANGLE) * r, node.y - Math.sin(LABEL_ANGLE) * r)).toBeGreaterThan(56);
    }
  });
  it('gives the same map for the same data', () => {
    const data = make(30, (i) => LAST[i % 5] ?? null);
    expect(orbit(data, REGIONS, TODAY)).toEqual(orbit([...data].reverse(), REGIONS, TODAY));
  });
  it('handles an empty map', () => expect(orbit([], REGIONS, TODAY).nodes).toEqual([]));
});
