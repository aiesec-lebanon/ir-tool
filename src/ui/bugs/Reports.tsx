import { useMutation, useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { type BugStatus, isOpenBug } from '../../shared/domain.ts';
import { useToast } from '../aiesec/Toast.tsx';
import { api, ask, type Bug, bugs, client, me } from '../api.ts';
import { problems, followUps as told, bugs as words } from '../copy.ts';
import { ago, today as dayOf, useToday } from '../days.ts';
import { Example } from '../frame/Example.tsx';
import { Waiting } from '../frame/Frame.tsx';
import { Segment } from '../frame/Segment.tsx';

/** All of them for an admin, for everyone else their own. */
export function Reports() {
  const { admin } = useSuspenseQuery(me).data;
  const { data, isError } = useQuery(bugs);
  if (!data) return isError ? <p className="reports muted">{problems.notLoaded}</p> : <Waiting />;
  const open = data.filter(({ status }) => isOpenBug(status));
  const closed = data.filter(({ status }) => !isOpenBug(status));
  return (
    <div className="reports">
      <h2 className="ae-h4">{admin ? words.all(open.length) : words.yours}</h2>
      {data.length === 0 && (
        <Example>
          <List bugs={examples()} admin={false} />
        </Example>
      )}
      <List bugs={open} admin={admin} />
      {closed.length > 0 && (
        <>
          <h2 className="ae-h4">{words.closed}</h2>
          <List bugs={closed} admin={admin} />
        </>
      )}
    </div>
  );
}

const examples = (): Bug[] =>
  words.examples.map(({ what, status }, id) => ({
    ...{ id, what, status, reporterName: '', page: null, browser: null, hasPicture: false },
    createdAt: new Date().toISOString(),
  }));

function List({ bugs, admin }: { bugs: Bug[]; admin: boolean }) {
  const today = useToday();
  if (bugs.length === 0) return null;
  return (
    <ul>
      {bugs.map(({ id, what, page, browser, status, reporterName, createdAt, hasPicture }) => (
        <li key={id} className="bug">
          <p className="bug__what ae-body">{what}</p>
          <p className="ae-body-sm muted">
            {admin && `${reporterName}. `}
            {words.when(ago(dayOf(new Date(createdAt)), today))}
            {admin && page && (
              <>
                {', '}
                <Link className="link" to={page}>
                  {page}
                </Link>
              </>
            )}
          </p>
          {admin && browser && <p className="ae-caption muted">{browser}</p>}
          {admin && hasPicture && (
            <a href={`/api/bugs/${id}/picture`} target="_blank" rel="noreferrer">
              <img src={`/api/bugs/${id}/picture`} alt={words.picture(reporterName)} loading="lazy" />
            </a>
          )}
          {admin ? <Change id={id} status={status} /> : <p className="ae-label">{words.status[status]}</p>}
        </li>
      ))}
    </ul>
  );
}

function Change({ id, status }: { id: number; status: BugStatus }) {
  const toast = useToast();
  const change = useMutation({
    mutationFn: (status: BugStatus) => ask(api.bugs[':id'].status.$put({ param: { id: `${id}` }, json: { status } })),
    onSuccess: (answer) => client.setQueryData(bugs.queryKey, answer),
    onError: () => toast.show({ tone: 'danger', title: told.failed }),
  });
  const shown = change.isPending ? change.variables : status;
  return <Segment label={words.statusOf} options={words.status} value={shown} onChange={change.mutate} />;
}
