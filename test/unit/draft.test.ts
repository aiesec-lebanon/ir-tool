import { beforeEach, describe, expect, it, vi } from 'vitest';
import { newCommunication } from '../../src/shared/domain.ts';
import {
  type Draft,
  draftKey,
  draftOf,
  forget,
  hasText,
  isKept,
  keep,
  missing,
  onlyProgramme,
  pickUp,
  toConversation,
  withPartner,
} from '../../src/ui/log/draft.ts';

const start: Draft = {
  partnerId: null,
  type: null,
  topic: null,
  programme: null,
  occurredOn: '2027-01-11',
  notes: '',
  next: null,
  what: '',
  assigneeId: 1,
};
const full: Draft = {
  ...start,
  partnerId: 103,
  type: 'call',
  topic: 'partnership_deal',
  programme: 'gta',
  notes: ' They signed. ',
  next: '2027-01-14',
  what: ' Post both places ',
};

describe('what a conversation needs', () => {
  it('is asked for from top to bottom', () => {
    expect(missing(start)).toEqual(['with', 'how', 'about', 'next']);
    expect(missing({ ...full, what: '  ' })).toEqual(['what']);
    expect(missing({ ...full, next: 'nothing', what: '' })).toEqual([]);
    expect(missing({ ...full, programme: null, notes: '' })).toEqual([]);
  });

  it('becomes what the server accepts', () => {
    const conversation = toConversation(full);
    expect(newCommunication.parse(conversation)).toEqual(conversation);
    expect(conversation).toMatchObject({
      notes: 'They signed.',
      followUp: { what: 'Post both places', dueOn: '2027-01-14', assigneeId: 1 },
    });
    expect(toConversation({ ...full, next: 'nothing' })?.followUp).toBeNull();
    expect(toConversation(start)).toBeNull();
  });

  it('starts with the programme of a partner that has only one', () => {
    const partner = { id: 1, gv: null, gta: null, gte: null, lastOn: null, approved: 0 };
    expect(onlyProgramme({ ...partner, gta: 'paused' })).toBe('gta');
    expect(onlyProgramme({ ...partner, gv: 'active', gta: 'paused' })).toBeNull();
    expect(onlyProgramme(partner)).toBeNull();
    expect(onlyProgramme(undefined)).toBeNull();
  });

  it('changes the programme with the partner, but never one that was chosen', () => {
    const partner = { id: 1, gv: null, gta: null, gte: null, lastOn: null, approved: 0 };
    const [volunteer, teacher] = [
      { ...partner, gv: 'active' as const },
      { ...partner, id: 2, gte: 'active' as const },
    ];
    expect(withPartner({ ...start, programme: 'gv' }, volunteer, 2, teacher)).toEqual({
      partnerId: 2,
      programme: 'gte',
    });
    expect(withPartner({ ...start, programme: 'gta' }, volunteer, 2, teacher)).toEqual({
      partnerId: 2,
      programme: 'gta',
    });
    expect(withPartner({ ...start, programme: 'gv' }, volunteer, 3, undefined)).toEqual({
      partnerId: 3,
      programme: null,
    });
  });
});

describe('a draft', () => {
  const kept = new Map<string, string>();
  beforeEach(() => {
    kept.clear();
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => kept.set(key, value),
      removeItem: (key: string) => kept.delete(key),
    });
  });

  it('is kept once it holds text, and only for the same person, office and partner', () => {
    const key = draftKey(1, 148, 103);
    keep(key, full, start);
    expect(pickUp(key, start)).toEqual(full);
    for (const other of [draftKey(2, 148, 103), draftKey(1, 1481, 103), draftKey(1, 148, null)])
      expect(pickUp(other, start)).toEqual(start);
    forget(key);
    expect(pickUp(key, start)).toEqual(start);
  });

  it('goes when its text is taken out again', () => {
    keep('a', full, start);
    keep('a', { ...full, notes: '', next: 'nothing' }, start);
    expect(kept.size).toBe(0);
    expect(hasText({ ...full, notes: '', next: 'nothing' })).toBe(false);
  });

  it('of a saved conversation is kept only once something changed', () => {
    const talk: Parameters<typeof draftOf>[0] = {
      ...{ id: 7, partnerId: 103, authorId: 2, programme: null, occurredOn: '2027-01-03', notes: 'They signed.' },
      ...{ type: 'call', topic: 'ep_case', importId: null, createdAt: '', followUps: [] },
    };
    const open = {
      ...{ id: 9, what: 'Call back', dueOn: '2027-01-08', assigneeId: 2 },
      ...{ partnerId: 103, communicationId: 7, programme: null },
    };
    const saved = draftOf(talk, open, 1);
    expect(saved).toMatchObject({ next: '2027-01-08', what: 'Call back', assigneeId: 2, notes: 'They signed.' });
    expect(draftOf(talk, undefined, 1)).toMatchObject({ next: 'nothing', assigneeId: 1 });
    keep('b', saved, saved);
    expect(isKept('b')).toBe(false);
    keep('b', { ...saved, notes: 'They signed twice.' }, saved);
    expect(isKept('b')).toBe(true);
  });
});
