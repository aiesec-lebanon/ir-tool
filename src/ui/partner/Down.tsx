import { spoken, partner as words } from '../copy.ts';
import { useExample } from '../example.ts';
import { Example } from '../frame/Example.tsx';
import type { ChainProps } from './Chain.tsx';
import { Talk } from './Talk.tsx';

/** The chain on a phone: newest on top. */
export function Down({ officeId, home, mayEdit, talks, total, onMore }: ChainProps) {
  const example = useExample();
  const earlier = total - talks.length;
  if (total === 0)
    return (
      <Example>
        <ol className="chain-down">
          {example.talks.map((talk) => (
            <li key={talk.id} className="vstep">
              <Talk {...{ officeId, talk }} home={example.home} mayEdit={false} />
            </li>
          ))}
        </ol>
      </Example>
    );
  return (
    <>
      <ol className="chain-down" aria-label={spoken.chainDown}>
        {talks.map((talk) => (
          <li key={talk.id} className="vstep">
            <Talk {...{ officeId, home, mayEdit, talk }} opens />
          </li>
        ))}
      </ol>
      {earlier > 0 && (
        <button type="button" className="link ae-body" data-then={`talk-${talks.at(-1)?.id}`} onClick={onMore}>
          {words.earlier(earlier)}
        </button>
      )}
    </>
  );
}
