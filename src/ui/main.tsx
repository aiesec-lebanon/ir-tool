import './aiesec/tokens.css';
import './aiesec/bundle.css';
import './app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { STATUSES } from '../shared/domain.ts';
import { STATUS } from './copy.ts';
import { Ring } from './ring/Ring.tsx';

function RingCheck() {
  return (
    <main style={{ display: 'flex', gap: 48, padding: 64 }}>
      {STATUSES.map((status, i) => (
        <figure key={status} style={{ margin: 0, textAlign: 'center' }}>
          <Ring size={96} late={i === 0 ? null : i === 1 ? 4 : 0} statuses={{ gv: status, gta: status, gte: status }} />
          <figcaption className="ae-h4">{STATUS[status].name}</figcaption>
        </figure>
      ))}
    </main>
  );
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <RingCheck />
  </StrictMode>,
);
