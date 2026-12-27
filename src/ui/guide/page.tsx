import { Link, useParams } from '@tanstack/react-router';
import { guide as words } from '../copy.ts';
import { useTitle } from '../frame/focus.ts';
import { Headline } from '../frame/Headline.tsx';
import { Plain } from '../pages/Plain.tsx';
import { partsOf, ROLES } from './roles.ts';

export function HowItWorks() {
  return (
    <Plain title={words.title}>
      <p className="ae-body-lg muted">{words.idea}</p>
      <ul className="parts">
        {ROLES.map((role) => (
          <li key={role}>
            <h2 className="ae-body-lg">
              <Link className="link" to="/how-it-works/$role" params={{ role }}>
                {words.roles[role].name}
              </Link>
            </h2>
            <a
              className="parts__file link ae-body-sm"
              href={`/guides/${role}.pdf`}
              download
              aria-label={words.pdfOf(words.roles[role].name)}
            >
              {words.pdf}
            </a>
            <p className="ae-body muted">{words.roles[role].about}</p>
          </li>
        ))}
      </ul>
    </Plain>
  );
}

export function Guide() {
  const { role } = useParams({ from: '/how-it-works/$role' });
  useTitle(words.roles[role].title);
  return (
    <main className="guide">
      <header className="guide__head">
        <Link to="/">
          <img src="/brand/aiesec-logo-blue.svg" alt="AIESEC" />
        </Link>
        <Headline>{words.roles[role].title}</Headline>
        <p className="ae-body-lg muted">{words.roles[role].about}</p>
        <p className="guide__actions">
          <a className="ae-btn ae-btn--secondary ae-btn--lg ae-body" href={`/guides/${role}.pdf`} download>
            {words.download}
          </a>
          <Link className="link ae-body" to="/how-it-works">
            {words.others}
          </Link>
        </p>
      </header>
      {partsOf(role).map(({ shot, intro, steps }) => (
        <section key={shot} className="guide__part">
          <div className="words">
            <h2 className="ae-h3">{intro.title}</h2>
            <p className="ae-body-lg">{intro.body}</p>
            <dl>
              {steps.map(({ title, body }) => (
                <div key={title}>
                  <dt className="ae-body">{title}</dt>
                  <dd className="ae-body muted">{body}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="guide__picture">
            <img
              src={`/guides/${shot}.jpg`}
              alt={words.picture(intro.title)}
              width={1440}
              height={900}
              loading="lazy"
            />
          </div>
        </section>
      ))}
      <p className="guide__note ae-body-sm muted">{words.invented}</p>
    </main>
  );
}
