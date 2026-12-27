import { useSuspenseQuery } from '@tanstack/react-query';
import { CalendarDays, ChevronDown, X } from 'lucide-react';
import { type FormEvent, useId, useMemo, useRef, useState } from 'react';
import { Button as AriaButton, Dialog, DialogTrigger, Popover } from 'react-aria-components';
import { canPartner } from '../../shared/access.ts';
import { MOST_NOTES, MOST_WHAT, PROGRAMMES, TOPICS, TYPES } from '../../shared/domain.ts';
import { Avatar } from '../aiesec/Avatar.tsx';
import { Button } from '../aiesec/Button.tsx';
import { Calendar } from '../aiesec/Calendar.tsx';
import { Toast, useToast } from '../aiesec/Toast.tsx';
import { type Home, me, network, type Partnership } from '../api.ts';
import { useSave } from '../changes.ts';
import { search as finder, PROGRAMME, PROGRAMME_SHORT, spoken, TOPIC, TYPE, log as words } from '../copy.ts';
import { addDays, dayName, dueWhen, useToday } from '../days.ts';
import { usePhone } from '../frame/media.ts';
import { viewsOf } from '../network/partners.ts';
import { firstName, fullName, placeOf } from '../offices.ts';
import { Ring } from '../ring/Ring.tsx';
import { Finder } from '../search/Finder.tsx';
import { entries } from '../search/find.ts';
import { Ask, Choice } from './Ask.tsx';
import {
  type Draft,
  draftOf,
  type Field,
  forget,
  keep,
  leadsOn,
  missing,
  NOTHING,
  onlyProgramme,
  pickUp,
  toConversation,
  withPartner,
} from './draft.ts';
import { HOW } from './how.ts';

const LAST_HOW = 'last-how';
const lastHow = () => TYPES.find((type) => type === localStorage.getItem(LAST_HOW)) ?? null;

type Props = {
  officeId: number;
  home: Home;
  about: number | null;
  /** The one to change. Without it, a new one. */
  talk: Partnership['communications'][number] | undefined;
  /** Where the draft is kept. */
  kept: string;
  onClose: () => void;
  onSaved: () => void;
  onDelete: () => void;
};

export function Conversation({ officeId, home, about, talk, kept, onClose, onSaved, onDelete }: Props) {
  const { id: myId } = useSuspenseQuery(me).data;
  const offices = useSuspenseQuery(network).data;
  const today = useToday();
  const toast = useToast();
  const log = useSave(officeId, talk?.id);
  const form = useRef<HTMLFormElement>(null);
  const whatField = useRef<HTMLInputElement>(null);
  const ids = useId();
  const [tried, setTried] = useState(false);
  const phone = usePhone();

  const partnerOf = (id: number | null) => home.partners.find((partner) => partner.id === id);
  const [start] = useState<Draft>(() =>
    talk
      ? draftOf(
          talk,
          home.openFollowUps.find(({ communicationId }) => communicationId === talk.id),
          myId,
        )
      : {
          partnerId: about,
          type: lastHow(),
          topic: null,
          programme: onlyProgramme(partnerOf(about)),
          occurredOn: today,
          notes: '',
          next: null,
          what: '',
          assigneeId: myId,
        },
  );
  const [draft, setDraft] = useState(() => pickUp(kept, start));
  const set = (change: Partial<Draft>) => {
    const next = { ...draft, ...change };
    keep(kept, next, start);
    setDraft(next);
  };

  const views = useMemo(
    () => new Map(viewsOf(home.partners, home.openFollowUps, offices, today).map((view) => [view.id, view])),
    [home, offices, today],
  );
  const among = useMemo(
    () => entries(offices, offices.all, (id) => canPartner(officeId, id, offices.all), [...views.keys()]),
    [offices, officeId, views],
  );
  const ring = (id: number) => {
    const view = views.get(id);
    return view && <Ring statuses={view.statuses} late={view.late} size={30} />;
  };
  const partner = draft.partnerId === null ? null : fullName(placeOf(draft.partnerId, offices));

  const quick: [string, string][] = [
    [NOTHING, words.nothing],
    [addDays(today, 1), words.tomorrow],
    [addDays(today, 3), words.inThreeDays],
    [addDays(today, 7), words.inAWeek],
  ];
  const isQuick = quick.some(([day]) => day === draft.next);
  const toWhat = () => requestAnimationFrame(() => whatField.current?.focus());

  const team = home.members.filter(({ id, here }) => here || id === draft.assigneeId);
  const nameOf = ({ id, name }: Home['members'][number]) => {
    if (id === myId) return words.you;
    return team.some((other) => other.id !== id && firstName(other.name) === firstName(name)) ? name : firstName(name);
  };

  const open = tried ? missing(draft) : [];
  const errorOf = (field: Field) => (open.includes(field) ? words.errors[field] : undefined);
  const errorLine = (field: Field) =>
    open.includes(field) && (
      <p className="ask__error ae-body-sm" id={`${ids}-${field}`}>
        {words.errors[field]}
      </p>
    );
  const describedBy = (field: Field) => (open.includes(field) ? `${ids}-${field}` : undefined);

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (log.isPending) return;
    const conversation = toConversation(draft);
    if (!conversation) {
      setTried(true);
      const [first] = missing(draft);
      form.current?.querySelector<HTMLElement>(`[data-ask="${first}"] :is(input, button)`)?.focus();
      return;
    }
    log.mutate(conversation, {
      onSuccess: () => {
        forget(kept);
        localStorage.setItem(LAST_HOW, conversation.type);
        const { followUp } = conversation;
        const who = team.find(({ id }) => id === followUp?.assigneeId);
        const day = followUp && dueWhen(followUp.dueOn, today);
        const title = !day
          ? words.saved
          : !who || who.id === myId
            ? words.savedNextYou(day)
            : words.savedNext(nameOf(who), day);
        toast.show({ title });
        onSaved();
      },
    });
  };

  const day = dayName(draft.occurredOn, today);
  const [happened, short] =
    draft.occurredOn === today
      ? [words.happened.today, words.happened.phone.today]
      : draft.occurredOn === addDays(today, -1)
        ? [words.happened.yesterday, words.happened.phone.yesterday]
        : [words.happened.on(day), day];

  return (
    <form
      ref={form}
      className="panel__form"
      onSubmit={save}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) form.current?.requestSubmit();
      }}
      noValidate
    >
      <header className="panel__head">
        <h2 className={phone ? 'ae-h4' : 'ae-h3'} id="log-title">
          {talk ? words.editTitle : words.title}
        </h2>
        <DayButton
          className="ae-btn ae-btn--ghost ae-body panel__day"
          label={words.happened.pick}
          name={happened}
          value={draft.occurredOn}
          max={today}
          onPick={(occurredOn) => set({ occurredOn })}
        >
          {phone ? short : happened}
          <ChevronDown size={18} aria-hidden />
        </DayButton>
        <button type="button" className="ae-btn ae-btn--ghost ae-btn--icon" aria-label={spoken.close} onClick={onClose}>
          <X size={20} aria-hidden />
        </button>
      </header>
      <div className="panel__body">
        <Ask
          field="with"
          label={
            <span className="ae-label" id={`${ids}-label`}>
              {words.with}
            </span>
          }
          error={errorLine('with')}
        >
          <DialogTrigger>
            <AriaButton
              className="field field--pick ae-body"
              aria-label={`${words.with}: ${partner ?? finder.label}`}
              aria-describedby={describedBy('with')}
              data-invalid={open.includes('with') || undefined}
              autoFocus={draft.partnerId === null}
            >
              {draft.partnerId !== null && ring(draft.partnerId)}
              {partner ? <b>{partner}</b> : <span className="muted">{finder.label}</span>}
              <ChevronDown size={20} aria-hidden />
            </AriaButton>
            <Popover className="ae-popover finder finder--field" placement="bottom start" offset={4}>
              <Dialog aria-label={finder.label}>
                {({ close }) => (
                  <Finder
                    label={finder.label}
                    none={finder.none}
                    among={among}
                    ring={ring}
                    onPick={(id) => {
                      set(withPartner(draft, partnerOf(draft.partnerId), id, partnerOf(id)));
                      close();
                    }}
                  />
                )}
              </Dialog>
            </Popover>
          </DialogTrigger>
        </Ask>
        <Choice
          field="how"
          label={words.how}
          options={TYPES.map((type) => {
            const Sign = HOW[type];
            return [
              type,
              <>
                <Sign key="sign" size={18} aria-hidden />
                {TYPE[type]}
              </>,
            ];
          })}
          value={draft.type}
          onChange={(type) => set({ type })}
          error={errorOf('how')}
        />
        <Choice
          field="about"
          label={words.about}
          options={TOPICS.map((topic) => [topic, TOPIC[topic]])}
          value={draft.topic}
          onChange={(topic) => set({ topic })}
          error={errorOf('about')}
        />
        <Ask
          label={
            <span className="ae-label" id={`${ids}-for`}>
              {words.for}
            </span>
          }
        >
          {/* biome-ignore lint/a11y/useSemanticElements: a fieldset cannot be laid out as a row in every browser */}
          <div className="picks" role="group" aria-labelledby={`${ids}-for`}>
            {PROGRAMMES.map((programme) => (
              <button
                key={programme}
                type="button"
                className="pick ae-body-sm"
                aria-label={PROGRAMME[programme]}
                aria-pressed={draft.programme === programme}
                onClick={() => set({ programme: draft.programme === programme ? null : programme })}
              >
                <i className="swatch" data-programme={programme} />
                {phone ? PROGRAMME_SHORT[programme] : PROGRAMME[programme]}
              </button>
            ))}
          </div>
        </Ask>
        <Ask
          label={
            <label className="ae-label" htmlFor={`${ids}-notes`}>
              {words.notes}
            </label>
          }
        >
          <textarea
            id={`${ids}-notes`}
            className="field ae-body"
            rows={phone ? 2 : 5}
            maxLength={MOST_NOTES}
            value={draft.notes}
            aria-describedby={`${ids}-hint`}
            onChange={(event) => set({ notes: event.target.value })}
          />
          <p className="panel__hint ae-caption muted" id={`${ids}-hint`}>
            {words.notesHint}
          </p>
        </Ask>
        <hr className="panel__line" />
        <Choice
          field="next"
          label={words.next}
          options={quick}
          value={isQuick ? draft.next : null}
          onChange={(next) => set({ next })}
          onClickCapture={(event) => event.detail > 0 && toWhat()}
          error={errorOf('next')}
        >
          <DayButton
            className="pick ae-body-sm"
            label={words.pickDay}
            value={leadsOn(draft) && !isQuick ? draft.next : null}
            min={today}
            onPick={(next) => {
              set({ next });
              toWhat();
            }}
          >
            <CalendarDays size={18} aria-hidden />
            {leadsOn(draft) && !isQuick ? dayName(draft.next ?? '', today) : words.pickDay}
          </DayButton>
        </Choice>
        {leadsOn(draft) && (
          <>
            <Ask field="what" label={<span />} error={errorLine('what')}>
              <input
                ref={whatField}
                className="field ae-body"
                aria-label={words.what}
                aria-invalid={open.includes('what') || undefined}
                aria-describedby={describedBy('what')}
                placeholder={words.what}
                maxLength={MOST_WHAT}
                value={draft.what}
                onChange={(event) => set({ what: event.target.value })}
              />
            </Ask>
            <Choice
              label={words.who}
              options={team
                .toSorted((a, b) => Number(b.id === myId) - Number(a.id === myId) || a.name.localeCompare(b.name))
                .map((member) => [
                  `${member.id}`,
                  <>
                    <Avatar key="face" name={member.name} size="sm" decorative />
                    {nameOf(member)}
                  </>,
                ])}
              value={`${draft.assigneeId}`}
              onChange={(id) => set({ assigneeId: Number(id) })}
            />
          </>
        )}
      </div>
      <footer className="panel__foot">
        {talk && (
          <Button variant="ghost" className="muted" onClick={onDelete}>
            {words.delete[talk.type]}
          </Button>
        )}
        <div className="panel__problem" role="alert">
          {log.isError && (
            <Toast
              tone={navigator.onLine ? 'danger' : 'warning'}
              title={navigator.onLine ? words.errors.failed : words.errors.offline}
            />
          )}
        </div>
        <Button type="submit" variant="primary" size="lg" loading={log.isPending}>
          {talk ? words.saveChanges : words.save}
        </Button>
      </footer>
    </form>
  );
}

type DayProps = {
  className: string;
  label: string;
  /** For a screen reader, when less is shown. */
  name?: string;
  value: string | null;
  min?: string;
  max?: string;
  onPick: (day: string) => void;
  children: React.ReactNode;
};

function DayButton({ className, label, name, value, onPick, children, ...range }: DayProps) {
  return (
    <DialogTrigger>
      <AriaButton className={className} aria-label={name} data-selected={value !== null || undefined}>
        {children}
      </AriaButton>
      <Popover className="ae-popover ae-popover--calendar" placement="bottom end" offset={6}>
        <Dialog className="ae-calendar-dialog" aria-label={label}>
          {({ close }) => (
            <Calendar
              autoFocus
              aria-label={label}
              value={value}
              {...range}
              onChange={(day) => {
                close();
                onPick(day);
              }}
            />
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
