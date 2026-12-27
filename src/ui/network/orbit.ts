// Distance is time since the last conversation, direction is the region.

export type OrbitPartner = {
  id: number;
  name: string;
  country: string | null;
  regionId: number;
  lastOn: string | null;
};
export type OrbitNode = { id: number; ring: number; x: number; y: number };
export type Orbit = {
  radii: number[];
  outer: number;
  nodes: OrbitNode[];
  regions: { id: number; angle: number }[];
};

const TURN = Math.PI * 2;
const RING_DAYS = [7, 30, 90];
export const RINGS = RING_DAYS.length + 1;
const FIRST_RADIUS = 104;
const ROOM = { mcs: { slot: 78, ring: 74, row: 66 }, lcs: { slot: 96, ring: 88, row: 82 } };
const RING_NAME = 60;
const STRETCH = 1.15;
const REGION_GAP = 0.12;
const MIN_REGION_SPAN = 0.5;
// The ring names sit here, so partners stay out of it.
export const LABEL_ANGLE = (-3 * Math.PI) / 4;
const LABEL_WEDGE = 0.36;

export function ringOf(lastOn: string | null, today: string): number {
  if (!lastOn) return RING_DAYS.length;
  const days = (Date.parse(today) - Date.parse(lastOn)) / 86_400_000;
  const ring = RING_DAYS.findIndex((limit) => days <= limit);
  return ring === -1 ? RING_DAYS.length : ring;
}

export function orbit(partners: OrbitPartner[], regionOrder: number[], today: string): Orbit {
  const room = partners.some((p) => p.country) ? ROOM.lcs : ROOM.mcs;
  const radiusFor = (count: number, rows: number) => (((count - 1) * room.slot) / rows + room.slot + RING_NAME) / TURN;
  const home = new Map<number, number>();
  const present = regionOrder.filter((id) => partners.some((p) => p.regionId === id));
  const free = TURN - LABEL_WEDGE - (present.length - 1) * REGION_GAP;
  const weights = present.map((id) => partners.filter((p) => p.regionId === id).length / partners.length);
  const spare = Math.max(0, free - present.length * MIN_REGION_SPAN);
  const spans = weights.map((w) => MIN_REGION_SPAN + w * spare);

  let angle = LABEL_ANGLE + LABEL_WEDGE / 2;
  const regions = present.map((id, i) => {
    const span = spans[i] ?? 0;
    const members = partners.filter((p) => p.regionId === id).sort(byCountry);
    for (const [k, p] of members.entries()) home.set(p.id, angle + (span * (k + 0.5)) / members.length);
    const centre = angle + span / 2;
    angle += span + REGION_GAP;
    return { id, angle: centre };
  });

  const rings = Array.from({ length: RING_DAYS.length + 1 }, (_, r) =>
    partners.filter((p) => ringOf(p.lastOn, today) === r),
  );
  const radii: number[] = [];
  let outer = 0;
  const nodes = rings.flatMap((members, ring) => {
    const base = ring === 0 ? FIRST_RADIUS : outer + room.ring;
    let rows = 1;
    while (radiusFor(members.length, rows) > base * STRETCH) rows++;
    const radius = Math.max(base, radiusFor(members.length, rows));
    radii.push(radius);
    outer = radius + (rows - 1) * room.row;

    const edge = (room.slot + RING_NAME) / 2 / radius;
    const inOrder = members
      .map((p) => ({ id: p.id, angle: home.get(p.id) ?? 0 }))
      .sort((p, q) => p.angle - q.angle || p.id - q.id);
    const angles = spread(
      inOrder.map((p) => p.angle),
      room.slot / rows / radius,
      LABEL_ANGLE + edge,
      LABEL_ANGLE + TURN - edge,
    );
    return inOrder.map(({ id }, i) => {
      const a = angles[i] ?? 0;
      const r = radius + (i % rows) * room.row;
      return { id, ring, x: Math.cos(a) * r, y: Math.sin(a) * r };
    });
  });
  return { radii, outer, nodes: nodes.sort((a, b) => a.id - b.id), regions };
}

const byCountry = (a: OrbitPartner, b: OrbitPartner) =>
  (a.country ?? a.name).localeCompare(b.country ?? b.name) ||
  Number(a.country !== null) - Number(b.country !== null) ||
  a.name.localeCompare(b.name);

// Isotonic regression: neighbours at least `gap` apart, each angle moved as little as possible.
export function spread(angles: number[], gap: number, from: number, to: number): number[] {
  const order = angles.map((angle, i) => ({ angle, i })).sort((p, q) => p.angle - q.angle);
  const pools: { sum: number; count: number }[] = [];
  order.forEach(({ angle }, k) => {
    pools.push({ sum: angle - k * gap, count: 1 });
    for (let last = pools.length - 1; last > 0; last--) {
      const [p, q] = [pools[last - 1], pools[last]];
      if (!p || !q || p.sum / p.count <= q.sum / q.count) break;
      pools.splice(last - 1, 2, { sum: p.sum + q.sum, count: p.count + q.count });
    }
  });
  const highest = to - (angles.length - 1) * gap;
  const result = [...angles];
  let k = 0;
  for (const { sum, count } of pools) {
    const start = Math.min(Math.max(sum / count, from), highest);
    for (let j = 0; j < count; j++, k++) result[order[k]?.i ?? 0] = start + k * gap;
  }
  return result;
}
