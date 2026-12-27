import type { ReactNode } from 'react';
import { Skeleton } from '../aiesec/Skeleton.tsx';

export function Frame({ words, picture, plain }: { words: ReactNode; picture?: ReactNode; plain?: boolean }) {
  return (
    <main className="frame" id="main">
      <section className="words">{words}</section>
      <section className={plain ? 'picture picture--plain' : 'picture'}>{picture}</section>
    </main>
  );
}

export function Waiting({ lines = 4 }: { lines?: number }) {
  return (
    <div className="waiting" aria-busy="true">
      <Skeleton lines={lines} />
    </div>
  );
}
