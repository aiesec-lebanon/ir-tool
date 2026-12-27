import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { useMemo, useState } from 'react';
import { canPartner } from '../../shared/access.ts';
import { MOST_ROWS } from '../../shared/import.ts';
import { Button } from '../aiesec/Button.tsx';
import { useToast } from '../aiesec/Toast.tsx';
import { ApiError, type Home, home as homeOf, imports, me, network } from '../api.ts';
import { useImport, useTakeBack } from '../changes.ts';
import { log, partner, problems, followUps as told, importer as words } from '../copy.ts';
import { today as dayOf, longDay, useToday } from '../days.ts';
import { Frame, Waiting } from '../frame/Frame.tsx';
import { Headline } from '../frame/Headline.tsx';
import { Question } from '../frame/Question.tsx';
import { Segment } from '../frame/Segment.tsx';
import { entries } from '../search/find.ts';
import { Check } from './Check.tsx';
import { nameKey } from './names.ts';
import { Paste } from './Paste.tsx';
import { type Answers, columnsOf, type Order, orderOf, parse, rowsOf, type Sheet, toImport } from './read-sheet.ts';

export function ImportPage() {
  const { officeId } = useParams({ from: '/signed-in/o/$officeId' });
  const { data, isError } = useQuery(homeOf(officeId));
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const read = (text: string) => {
    const next = parse(text);
    const wrong = next.rows.length === 0 ? words.nothing : next.rows.length > MOST_ROWS ? words.tooMany : null;
    setProblem(wrong);
    if (!wrong) setSheet(next);
  };
  if (!data) return <Frame words={isError ? <Headline>{problems.broken.title}</Headline> : <Waiting lines={6} />} />;
  if (sheet) return <Checking officeId={officeId} home={data} sheet={sheet} onAgain={() => setSheet(null)} />;
  return (
    <Frame
      words={
        <>
          <Back officeId={officeId} />
          <Headline>{words.title}</Headline>
          <p className="import__how ae-body-lg muted">{words.how}</p>
          <Earlier officeId={officeId} />
        </>
      }
      picture={<Paste onText={read} problem={problem} />}
    />
  );
}

const Back = ({ officeId }: { officeId: number }) => (
  <Link className="back ae-body-sm" to="/o/$officeId" params={{ officeId }}>
    <ArrowLeft size={16} aria-hidden />
    {partner.back}
  </Link>
);

type CheckingProps = { officeId: number; home: Home; sheet: Sheet; onAgain: () => void };

function Checking({ officeId, home, sheet, onAgain }: CheckingProps) {
  const { id: personId } = useSuspenseQuery(me).data;
  const offices = useSuspenseQuery(network).data;
  const today = useToday();
  const [columns, setColumns] = useState(() => columnsOf(sheet.headers));
  const [chosen, setChosen] = useState<Order | null>(null);
  const [names, setNames] = useState<Answers['names']>({});
  const [days, setDays] = useState<Answers['days']>({});
  const [out, setOut] = useState<number[]>([]);
  const send = useImport(officeId);
  const takeBack = useTakeBack(officeId);
  const toast = useToast();
  const navigate = useNavigate();

  const settled = useMemo(
    () => orderOf(sheet.rows.map((cells) => cells[columns.indexOf('date')] ?? '')),
    [sheet, columns],
  );
  const order = settled ?? chosen ?? 'day';
  const known = useMemo(() => {
    const allowed = (id: number) => canPartner(officeId, id, offices.all);
    const partners = home.partners.map(({ id }) => id);
    return { offices: entries(offices, offices.all, allowed, partners), members: home.members, me: personId, today };
  }, [officeId, offices, home, personId, today]);
  const read = useMemo(
    () => rowsOf(sheet, { columns, order, names, days, out }, known),
    [sheet, columns, order, names, days, out, known],
  );
  // What needed a look at first stays on top when it has been answered.
  const first = useMemo(() => {
    const untouched = rowsOf(sheet, { columns, order, names: {}, days: {}, out: [] }, known);
    return untouched.toSorted((a, b) => Number(a.talk !== null) - Number(b.talk !== null)).map(({ at }) => at);
  }, [sheet, columns, order, known]);
  const rows = first.flatMap((at) => read[at] ?? []);
  const placeOf = useMemo(() => new Map(known.offices.map((office) => [office.id, office])), [known]);

  const talks = useMemo(() => toImport(read, today, columns.includes('done')), [read, columns, today]);
  const looks = read.filter((row) => !row.talk && !row.out).length;
  const missing = (['date', 'partner'] as const).find((field) => !columns.includes(field));
  const save = async () => {
    const { imported } = await send.mutateAsync(talks);
    const { id, added, already } = imported;
    const undo = () => {
      toast.dismiss(shown);
      takeBack.mutateAsync(id).then(
        () => toast.show({ title: words.undone }),
        () => toast.show({ tone: 'danger', title: told.failed }),
      );
    };
    const says = [added > 0 && words.done(added), already > 0 && words.already(already)].filter(Boolean).join(' ');
    const shown = toast.show({ title: says, ...(added > 0 ? { action: { label: words.undo, onClick: undo } } : {}) });
    navigate({ to: '/o/$officeId', params: { officeId } });
  };
  return (
    <Frame
      words={
        <>
          <Back officeId={officeId} />
          <Headline>{words.found(sheet.rows.length)}</Headline>
          <p className="import__how ae-body-lg muted" role="status">
            {missing
              ? words.missing[missing]
              : words.look(new Set(talks.map(({ partnerId }) => partnerId)).size, looks)}
          </p>
          {settled === null && (
            <div className="import__order">
              <p className="ae-body">{words.dayFirst.question}</p>
              <Segment
                label={words.dayFirst.question}
                options={{ day: words.dayFirst.day, month: words.dayFirst.month }}
                value={chosen}
                onChange={setChosen}
              />
            </div>
          )}
          <Button
            className="import__go"
            variant="primary"
            size="lg"
            disabled={talks.length === 0 || missing !== undefined || (settled === null && chosen === null)}
            loading={send.isPending}
            onClick={() => void save().catch(() => {})}
          >
            {words.action(talks.length)}
          </Button>
          {send.isError && (
            <p className="ask__error" role="alert">
              {send.error instanceof ApiError && send.error.status === 413 ? words.tooMuch : told.failed}
            </p>
          )}
          <p className="import__again">
            <button type="button" className="link ae-body" onClick={onAgain}>
              {words.again}
            </button>
          </p>
        </>
      }
      picture={
        <Check
          headers={sheet.headers}
          {...{ rows, columns, days, today }}
          names={placeOf}
          onColumn={(column, field) =>
            setColumns((old) => old.map((was, i) => (i === column ? field : was === field ? null : was)))
          }
          onName={({ cells }, partnerId) =>
            setNames((old) => ({ ...old, [nameKey(cells[columns.indexOf('partner')] ?? '')]: partnerId }))
          }
          onDay={({ at }, day) => setDays((old) => ({ ...old, [at]: day }))}
          onOut={({ at }, leave) => setOut((old) => (leave ? [...old, at] : old.filter((one) => one !== at)))}
        />
      }
    />
  );
}

function Earlier({ officeId }: { officeId: number }) {
  const { data = [] } = useQuery(imports(officeId));
  const [asked, setAsked] = useState<(typeof data)[number] | null>(null);
  const takeBack = useTakeBack(officeId);
  const toast = useToast();
  if (data.length === 0) return null;
  const undo = async () => {
    if (!asked) return;
    await takeBack.mutateAsync(asked.id);
    setAsked(null);
    toast.show({ title: words.undone });
  };
  return (
    <section className="earlier">
      <h2 className="ae-label">{words.earlier}</h2>
      <ul className="ae-body-sm">
        {data.map((one) => (
          <li key={one.id}>
            {words.size(longDay(dayOf(new Date(one.id))), one.size)}
            <button type="button" className="link" onClick={() => setAsked(one)}>
              {words.undo}
            </button>
          </li>
        ))}
      </ul>
      <Question
        open={asked !== null}
        title={words.sure.title}
        why={words.sure.why(asked?.size ?? 0)}
        stay={log.keep}
        go={words.undo}
        onStay={() => setAsked(null)}
        onGo={() => void undo().catch(() => {})}
        busy={takeBack.isPending}
        failed={takeBack.isError}
      />
    </section>
  );
}
