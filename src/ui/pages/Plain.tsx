import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { Button } from '../aiesec/Button.tsx';
import { me, network, signOut } from '../api.ts';
import { noAccess, privacy, problems } from '../copy.ts';
import { useTitle } from '../frame/focus.ts';
import { Headline } from '../frame/Headline.tsx';
import { mayOpenAny } from '../offices.ts';

export function Plain({ title, children }: { title: string; children?: ReactNode }) {
  useTitle(title);
  return (
    <main className="plain">
      <Link to="/">
        <img src="/brand/aiesec-logo-blue.svg" alt="AIESEC" />
      </Link>
      <div className="plain__middle">
        <Headline>{title}</Headline>
        {children}
      </div>
    </main>
  );
}

export function NoAccess() {
  const person = useQuery(me).data;
  const offices = useQuery({ ...network, enabled: Boolean(person?.held.length) }).data;
  const another = (
    <Button size="lg" onClick={signOut}>
      {noAccess.action}
    </Button>
  );
  if (!person?.held.length || !offices)
    return (
      <Plain title={noAccess.title}>
        {person && <p className="ae-body-lg">{noAccess.why(person.name)}</p>}
        {another}
      </Plain>
    );
  if (!mayOpenAny(person.held, offices))
    return (
      <Plain title={noAccess.notYet.title}>
        <p className="ae-body-lg">{noAccess.notYet.why}</p>
        {another}
      </Plain>
    );
  return (
    <Plain title={noAccess.notYours.title}>
      <p className="ae-body-lg">{noAccess.notYours.why}</p>
      <Button size="lg" href="/">
        {problems.notFound.action}
      </Button>
    </Plain>
  );
}

export function Privacy() {
  return (
    <Plain title={privacy.title}>
      <ul className="plain__lines ae-body-lg">
        {privacy.lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </Plain>
  );
}

export function NotFound() {
  return (
    <Plain title={problems.notFound.title}>
      <Button size="lg" href="/">
        {problems.notFound.action}
      </Button>
    </Plain>
  );
}

export function Broken() {
  return (
    <Plain title={problems.broken.title}>
      <Button size="lg" onClick={() => location.reload()}>
        {problems.broken.action}
      </Button>
    </Plain>
  );
}
