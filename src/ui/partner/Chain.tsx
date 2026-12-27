import '@xyflow/react/dist/base.css';
import { useNavigate } from '@tanstack/react-router';
import { type Node, type NodeProps, ReactFlow, useReactFlow, useViewportStore } from '@xyflow/react';
import { ArrowLeft, Plus } from 'lucide-react';
import { type RefObject, useEffect, useLayoutEffect, useMemo } from 'react';
import type { Home, Partnership } from '../api.ts';
import { spoken, partner as words } from '../copy.ts';
import { useExample } from '../example.ts';
import { Example } from '../frame/Example.tsx';
import { useSize } from '../frame/media.ts';
import { Talk, type TalkProps } from './Talk.tsx';

const STEP = 206;
const WIDE = 190;
const LEFT = 40;
const TOP = 174;
// What stands right of the newest conversation: the plus, or nothing.
const AFTER = { edit: 374, view: WIDE + LEFT };

type Talks = Partnership['communications'];
type TalkNode = Node<TalkProps & { first: boolean }, 'talk'>;
type NextNode = Node<Record<string, never>, 'next'>;

export type ChainProps = {
  officeId: number;
  home: Home;
  mayEdit: boolean;
  /** Newest first. */
  talks: Talks;
  total: number;
  onMore: () => void;
};

export default function Chain(props: ChainProps) {
  return props.total === 0 ? <Unbegun {...props} /> : <Moving {...props} />;
}

function Unbegun({ officeId, mayEdit }: ChainProps) {
  const { home, talks } = useExample();
  return (
    <div className="chain chain--unbegun">
      {mayEdit && <Next words={words.first} first />}
      <Example>
        <ol>
          {talks.toReversed().map((talk, i) => (
            <li key={talk.id} className="step" data-first={i === 0 || undefined}>
              <Talk {...{ officeId, home, talk }} mayEdit={false} />
            </li>
          ))}
        </ol>
      </Example>
    </div>
  );
}

function Moving({ officeId, home, mayEdit, talks, total, onMore }: ChainProps) {
  const [ref, size] = useSize<HTMLDivElement>();
  const nodes = useMemo(() => {
    const steps = talks.map(
      (talk, i): TalkNode => ({
        ...still(`${talk.id}`, -i * STEP),
        type: 'talk',
        ariaRole: 'listitem',
        data: { officeId, home, mayEdit, talk, first: i === total - 1 },
      }),
    );
    const next: NextNode = { ...still('next', STEP), type: 'next', ariaRole: 'listitem', data: {} };
    return [...steps.reverse(), ...(mayEdit ? [next] : [])];
  }, [officeId, home, mayEdit, talks, total]);

  const oldest = LEFT + (total - 1) * STEP;
  const room = (size?.width ?? 0) - LEFT - (mayEdit ? AFTER.edit : AFTER.view);
  const newest = Math.min(oldest, LEFT + Math.max(0, Math.floor(room / STEP)) * STEP);
  return (
    <div ref={ref} className="chain">
      {size && (
        <ReactFlow
          // The library says "application", which would switch a screen reader's own keys off.
          ref={(element) => {
            element?.setAttribute('role', 'group');
            element?.querySelector('.react-flow__nodes')?.setAttribute('role', 'list');
          }}
          aria-label={spoken.chain}
          nodes={nodes}
          nodeTypes={TYPES}
          defaultViewport={{ x: newest, y: 0, zoom: 1 }}
          minZoom={1}
          maxZoom={1}
          translateExtent={[
            [-oldest, 0],
            [size.width - newest, size.height],
          ]}
          nodesDraggable={false}
          nodesConnectable={false}
          nodesFocusable={false}
          elementsSelectable={false}
          disableKeyboardA11y
          zoomOnScroll={false}
          zoomOnPinch={false}
          zoomOnDoubleClick={false}
          preventScrolling={false}
        >
          <Sideways
            {...{ newest, oldest, total, onMore }}
            then={`talk-${talks.at(-1)?.id}`}
            chain={ref}
            loaded={talks.length}
            width={size.width}
          />
        </ReactFlow>
      )}
    </div>
  );
}

const still = (id: string, x: number) => ({ id, position: { x, y: TOP }, width: 1, height: 1 });

type SidewaysProps = {
  chain: RefObject<HTMLElement | null>;
  newest: number;
  oldest: number;
  width: number;
  loaded: number;
  total: number;
  then: string;
  onMore: () => void;
};

/** Moves by wheel, by focus and by "7 earlier", never up or down. */
function Sideways({ chain, newest, oldest, width, loaded, total, then, onMore }: SidewaysProps) {
  const { getViewport, setViewport } = useReactFlow();
  const earlier = useViewportStore(({ transform: [x] }) => Math.max(0, total - 1 - Math.floor(x / STEP)));
  const go = (x: number) => setViewport({ x: Math.min(oldest, Math.max(newest, x)), y: 0, zoom: 1 });

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new conversation brings the newest end back
  useLayoutEffect(() => {
    go(newest);
  }, [newest, total]);

  // Loads before somebody gets there.
  const close = loaded < total && loaded - (total - earlier) < width / STEP;
  useEffect(() => {
    if (close) onMore();
  }, [close, onMore]);

  useEffect(() => {
    const element = chain.current;
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      go(getViewport().x - event.deltaX);
    };
    const onFocus = (event: FocusEvent) => {
      const id = (event.target as Element).closest('.react-flow__node')?.getAttribute('data-id');
      const node = id && document.querySelector<HTMLElement>(`.react-flow__node[data-id="${id}"] > *`);
      if (!node || !element) return;
      const left = node.getBoundingClientRect().left - element.getBoundingClientRect().left;
      if (left < 0) go(getViewport().x - left + LEFT);
      if (left + WIDE > width) go(getViewport().x - (left + WIDE + LEFT - width));
    };
    element?.addEventListener('wheel', onWheel, { passive: false });
    element?.addEventListener('focusin', onFocus);
    return () => {
      element?.removeEventListener('wheel', onWheel);
      element?.removeEventListener('focusin', onFocus);
    };
  });

  if (earlier === 0) return null;
  const page = Math.max(1, Math.floor((width - LEFT) / STEP)) * STEP;
  return (
    <button
      type="button"
      className="chain__earlier back ae-body-sm"
      data-then={then}
      onClick={() => go(getViewport().x + page)}
    >
      <ArrowLeft size={16} aria-hidden />
      {words.earlier(earlier)}
    </button>
  );
}

const TYPES = { talk: TalkStep, next: NextStep };

function TalkStep({ data: { first, ...data } }: NodeProps<TalkNode>) {
  return (
    <div className="step" data-first={first || undefined}>
      <Talk {...data} opens />
    </div>
  );
}

function NextStep() {
  return <Next words={words.next} />;
}

function Next({ words, first = false }: { words: string; first?: boolean }) {
  const navigate = useNavigate();
  return (
    <div className="step step--add" data-first={first || undefined}>
      <div className="step__when" />
      <button
        type="button"
        className="step__bead"
        aria-label={words}
        onClick={() => navigate({ to: '.', search: (old) => ({ ...old, log: '1' }) })}
      >
        <Plus size={18} aria-hidden />
      </button>
      <p className="step__ask ae-body muted" aria-hidden="true">
        {words}
      </p>
    </div>
  );
}
