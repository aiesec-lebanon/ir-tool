import { Link, useSearch } from '@tanstack/react-router';
import { Button } from '../aiesec/Button.tsx';
import { signIn } from '../copy.ts';
import { Headline } from '../frame/Headline.tsx';

const RINGS = [130, 225, 320, 415];
const PARTNERS = [
  [327, 515],
  [612, 595],
  [363, 239],
  [523, 141],
  [384, 765],
  [121, 422],
  [849, 522],
  [265, 74],
  [173, 768],
  [635, 816],
];
const PROMISES = [
  [553, 385],
  [258, 318],
];

export function SignIn() {
  const { to, failed, expired } = useSearch({ from: '/signin' });
  const why = failed ? signIn.failed : expired ? signIn.expired : null;
  return (
    <main className="door">
      <section className="door__words">
        <img src="/brand/aiesec-logo-blue.svg" alt="AIESEC" />
        <div className="door__middle">
          <Headline size="ae-display">{signIn.title}</Headline>
          {why && (
            <p className="ae-body" role="status">
              {why}
            </p>
          )}
          <Button
            as="a"
            variant="primary"
            size="lg"
            href={`/api/auth/login${to ? `?to=${encodeURIComponent(to)}` : ''}`}
          >
            {signIn.action}
          </Button>
          <p className="ae-body muted">{signIn.who}</p>
        </div>
        <p className="door__links ae-body-sm">
          <Link className="link" to="/how-it-works">
            {signIn.how}
          </Link>
          <Link className="link" to="/status">
            {signIn.status}
          </Link>
          <Link className="link" to="/privacy">
            {signIn.privacy}
          </Link>
        </p>
      </section>
      <section className="door__picture" aria-hidden="true">
        <svg viewBox="0 0 880 900" preserveAspectRatio="xMidYMid slice" role="presentation">
          {RINGS.map((r) => (
            <circle key={r} cx="440" cy="450" r={r} strokeOpacity=".45" strokeWidth="1.5" />
          ))}
          {PROMISES.map(([x, y]) => (
            <line key={x} x1="440" y1="450" x2={x} y2={y} />
          ))}
          {PARTNERS.map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="20" />
          ))}
          {PROMISES.map(([x, y]) => (
            <circle key={x} className="door__promise" cx={x} cy={y} r="30" />
          ))}
          <circle cx="440" cy="450" r="74" />
          <image href="/brand/aiesec-human-white.svg" x="394" y="404" width="92" height="92" />
        </svg>
      </section>
    </main>
  );
}
