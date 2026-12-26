import '@xyflow/react/dist/base.css';
import { Link } from '@tanstack/react-router';
import { type Node, type NodeProps, ReactFlow, type ReactFlowInstance } from '@xyflow/react';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { network, STATUS, spoken } from '../copy.ts';
import { ago, useToday } from '../days.ts';
import { fullName } from '../offices.ts';
import { REGIONS } from '../regions.ts';
import { Ring, ringLabel } from '../ring/Ring.tsx';
import { Stroke } from '../ring/Stroke.tsx';
import { LABEL_ANGLE, type Orbit, orbit } from './orbit.ts';
import type { PartnerView } from './partners.ts';

const REGION_AT = 72;
// Names stand under a partner, except in the upper part of the map.
const ABOVE = -0.25;
const LOWER = 6;
const KEY = ['active', 'prospect', 'paused', 'inactive'] as const;

type Spot = { x: number; y: number };
type Region = Spot & { id: number; name: string; beside: boolean };
type SkyData = { orbit: Orbit; regions: Region[]; lines: (Spot & { id: number; late: boolean; dim: boolean })[] };
type MateData = {
  officeId: number;
  partner: PartnerView;
  above: boolean;
  far: boolean;
  dim: boolean;
  onPoint: (id: number | null) => void;
};
type Sky = Node<SkyData, 'sky'>;
type Mate = Node<MateData, 'mate'>;

type Props = {
  officeId: number;
  /** Everyone keeps their place, also when a filter hides somebody. */
  everyone: PartnerView[];
  partners: PartnerView[];
  regionName: (id: number) => string;
  pointed: number | null;
  onPoint: (id: number | null) => void;
};

export default function NetworkMap({ officeId, everyone, partners, regionName, pointed, onPoint }: Props) {
  const today = useToday();
  const place = useMemo(() => orbit(everyone, REGIONS, today), [everyone, today]);
  const regions = useMemo(
    () =>
      place.regions.map(({ id, angle }): Region => {
        const [x, y] = [Math.cos(angle) * (place.outer + REGION_AT), Math.sin(angle) * (place.outer + REGION_AT)];
        return { id, name: regionName(id), x, y, beside: Math.abs(x) > Math.abs(y) };
      }),
    [place, regionName],
  );
  const shown = place.nodes.flatMap((node) => {
    const partner = partners.find(({ id }) => id === node.id);
    return partner ? [{ ...node, partner, dim: pointed !== null && pointed !== node.id }] : [];
  });
  const round = ({ x, y }: Spot) => (Math.atan2(y, x) - LABEL_ANGLE + 2 * Math.PI) % (2 * Math.PI);
  const mates = shown
    .toSorted((a, b) => a.ring - b.ring || round(a) - round(b))
    .map(
      ({ partner, ring, dim, x, y }): Mate => ({
        ...still(`${partner.id}`, x, y),
        type: 'mate',
        data: { officeId, partner, dim, onPoint, above: y / Math.hypot(x, y) < ABOVE, far: ring === 3 },
      }),
    );
  const lines = shown
    .filter(({ partner }) => partner.late !== null)
    .map(({ partner, x, y, dim }) => ({ id: partner.id, x, y, dim, late: (partner.late ?? 0) > 0 }));
  const sky: Sky = { ...still('sky', 0, 0), type: 'sky', data: { orbit: place, regions, lines } };
  return (
    <>
      <Fitted box={boxOf(place, regions)} nodes={[sky, ...mates]} />
      <ul className="key ae-caption" aria-label={spoken.key}>
        {KEY.map((status) => (
          <li key={status}>
            <Stroke status={status} width={30} />
            {STATUS[status].name}
          </li>
        ))}
      </ul>
    </>
  );
}

// Drawn from its middle, so it needs no size of its own.
const still = (id: string, x: number, y: number) => ({ id, position: { x, y }, width: 1, height: 1 });

type Box = { left: number; top: number; right: number; bottom: number };

function boxOf({ nodes }: Orbit, regions: Region[]): Box {
  const box: Box = { left: 0, top: 0, right: 0, bottom: 0 };
  const reach = (x: number, y: number, width: number, height: number) => {
    box.left = Math.max(box.left, width - x);
    box.right = Math.max(box.right, width + x);
    box.top = Math.max(box.top, height - y);
    box.bottom = Math.max(box.bottom, height + y);
  };
  for (const { x, y } of nodes) reach(x, y, 48, 56);
  for (const { x, y, beside, name } of regions) reach(x, y, beside ? name.length * 7 : 0, 12);
  return box;
}

/** Fits into the window, and never grows past its own size. In a narrow one it stays below the toolbar. */
function viewportFor({ left, top, right, bottom }: Box, width: number, height: number) {
  const above = width < 900 ? 72 : 0;
  const [x, y] = [width / 2, (height + above) / 2 + LOWER];
  const zoom = Math.min(1, x / left, x / right, (y - above) / top, (height - y) / bottom);
  return { x, y, zoom };
}

const TYPES = { sky: SkyNode, mate: MateNode };

function Fitted({ box, nodes }: { box: Box; nodes: (Sky | Mate)[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const flow = useRef<ReactFlowInstance<Sky | Mate>>(null);
  const [size, setSize] = useState<{ width: number; height: number }>();
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const view = size && viewportFor(box, size.width, size.height);
  const key = view && `${view.x} ${view.y} ${view.zoom}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a drag stays until the window or the network changes
  useLayoutEffect(() => {
    if (view) flow.current?.setViewport(view);
  }, [key]);
  return (
    <div ref={ref} className="map__flow">
      {view && (
        <ReactFlow
          // The library says "application", which would switch a screen reader's own keys off.
          ref={(element) => {
            element?.setAttribute('role', 'group');
          }}
          aria-label={spoken.map}
          nodes={nodes}
          nodeTypes={TYPES}
          onInit={(instance) => {
            flow.current = instance;
          }}
          defaultViewport={view}
          minZoom={0.2}
          maxZoom={2}
          nodesDraggable={false}
          nodesConnectable={false}
          nodesFocusable={false}
          elementsSelectable={false}
          disableKeyboardA11y
          zoomOnScroll={false}
          zoomOnDoubleClick={false}
          preventScrolling={false}
        />
      )}
    </div>
  );
}

function SkyNode({ data: { orbit, regions, lines } }: NodeProps<Sky>) {
  return (
    <>
      <svg width="1" height="1" className="map__sky" aria-hidden="true">
        {orbit.radii.map((r) => (
          <circle key={r} r={r} />
        ))}
        {lines.map(({ id, x, y, late, dim }) => (
          <path key={id} d={`M0 0L${x} ${y}`} data-late={late || undefined} data-dim={dim || undefined} />
        ))}
      </svg>
      {orbit.radii.map((r, i) => (
        <span
          key={r}
          className="map__ring ae-caption"
          style={{ left: Math.cos(LABEL_ANGLE) * r, top: Math.sin(LABEL_ANGLE) * r }}
          aria-hidden="true"
        >
          {network.rings[i]}
        </span>
      ))}
      {regions.map(({ id, name, x, y, beside }) => (
        <span
          key={id}
          className="map__region ae-label-sm"
          style={{ left: x, top: y, translate: `${beside ? (x < 0 ? '-100%' : '0') : '-50%'} -50%` }}
          aria-hidden="true"
        >
          {name}
        </span>
      ))}
      <span className="map__you">
        <img src="/brand/aiesec-human-white.svg" alt="" />
      </span>
    </>
  );
}

function MateNode({ data: { officeId, partner, above, far, dim, onPoint } }: NodeProps<Mate>) {
  const today = useToday();
  const { id, name, country, statuses, late, lastOn } = partner;
  const talked = lastOn ? ago(lastOn, today) : network.neverTalked;
  return (
    <Link
      className="map__node"
      to="/o/$officeId/partners/$partnerId"
      params={{ officeId, partnerId: id }}
      draggable={false}
      data-above={above || undefined}
      data-far={far || undefined}
      data-late={(late ?? 0) > 0 || undefined}
      data-dim={dim || undefined}
      aria-label={`${fullName(partner)}. ${talked}. ${ringLabel(statuses, late)}`}
      onPointerEnter={() => onPoint(id)}
      onPointerLeave={() => onPoint(null)}
      onFocus={() => onPoint(id)}
      onBlur={() => onPoint(null)}
    >
      <Ring statuses={statuses} late={late} />
      <span className="name ae-body-sm">
        {name}
        {country && <small>{country}</small>}
      </span>
    </Link>
  );
}
