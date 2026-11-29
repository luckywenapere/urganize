import { describe, expect, it } from 'vitest';
import {
  LIVE_AREAS_AT_START,
  MAX_CARDS_PER_ANSWER,
  PLAYBOOK_AREAS,
  canPublishPlaybooks,
  cleanPlaybookSources,
  pickPlaybookCards,
  playbookPromptBlock,
  toPlaybookSource,
  validateCardInput,
  validateFeedbackInput,
  type PlaybookCard,
} from './playbooks';

function card(over: Partial<PlaybookCard> & { id: string }): PlaybookCard {
  return {
    area: 'negotiation',
    title: 'A card',
    whenText: 'When something happens.',
    whatWeDo: 'We do the thing.',
    why: 'Because it works.',
    inNigeria: 'In Lagos it is different.',
    mistakes: 'Doing it late.',
    sourceNote: '',
    keywords: [],
    status: 'live',
    updatedAt: '2026-11-29T10:00:00Z',
    publishedAt: '2026-11-29T10:00:00Z',
    ...over,
  };
}

const december = card({
  id: 'c1',
  title: 'December show fees',
  keywords: ['show fee', 'promoter', 'december', 'booking'],
});
const deposit = card({ id: 'c2', title: 'Deposit first', keywords: ['deposit', 'show', 'promoter'] });
const presave = card({
  id: 'c3',
  area: 'promotion',
  title: 'Pre-save campaigns',
  keywords: ['pre-save', 'presave', 'smart link'],
});
const draft = card({ id: 'c4', title: 'Draft card', keywords: ['promoter'], status: 'draft' });

describe('areas', () => {
  it('has the eight areas, four of them live first', () => {
    expect(PLAYBOOK_AREAS).toHaveLength(8);
    expect(LIVE_AREAS_AT_START).toEqual(['promotion', 'marketing', 'music_business', 'negotiation']);
  });
});

describe('pickPlaybookCards', () => {
  const all = [december, deposit, presave, draft];

  it('finds the cards whose words are in the question, best first', () => {
    const picked = pickPlaybookCards('A promoter wants Ayo for a December show. Is ₦800k a fair show fee?', all);
    expect(picked.map((c) => c.id)).toEqual(['c1', 'c2']);
  });

  it('never uses a draft or archived card', () => {
    const picked = pickPlaybookCards('promoter', [draft, card({ id: 'a', status: 'archived', keywords: ['promoter'] })]);
    expect(picked).toEqual([]);
  });

  it('needs more than one weak match, so small talk gets no cards', () => {
    expect(pickPlaybookCards('hello, how are you?', all)).toEqual([]);
    expect(pickPlaybookCards('show me my tasks', all)).toEqual([]);
  });

  it('matches plurals and hyphen-free spellings', () => {
    expect(pickPlaybookCards('how do presaves work?', all).map((c) => c.id)).toEqual(['c3']);
    expect(pickPlaybookCards('should we run a pre save?', all).map((c) => c.id)).toEqual(['c3']);
  });

  it('counts a keyword twice when it is also in the title', () => {
    const distributor = card({ id: 'd', title: 'Picking a distributor', keywords: ['distributor', 'upload'] });
    expect(pickPlaybookCards('Which distributor should we use?', [distributor]).map((c) => c.id)).toEqual(['d']);
    expect(pickPlaybookCards('Can you upload the cover?', [distributor])).toEqual([]);
  });

  it('uses at most three cards', () => {
    const many = Array.from({ length: 6 }, (_, i) => card({ id: `m${i}`, keywords: ['deposit', 'promoter'] }));
    expect(pickPlaybookCards('promoter deposit', many)).toHaveLength(MAX_CARDS_PER_ANSWER);
  });

  it('only reads the areas it is told are live', () => {
    expect(pickPlaybookCards('how do presaves work?', all, { areas: ['negotiation'] })).toEqual([]);
  });
});

describe('playbookPromptBlock', () => {
  it('is empty with no cards', () => {
    expect(playbookPromptBlock([])).toBe('');
  });

  it('gives each card its five parts and tells the model how to use them', () => {
    const block = playbookPromptBlock([december]);
    expect(block).toContain('Urganize playbook');
    expect(block).toContain('December show fees (Negotiation)');
    expect(block).toContain('What we do: We do the thing.');
    expect(block).toContain('In Nigeria: In Lagos it is different.');
    expect(block).toMatch(/ignore/i);
    expect(block).not.toContain('c1');
  });

  it('leaves out an empty part', () => {
    expect(playbookPromptBlock([card({ id: 'x', mistakes: '' })])).not.toContain('Mistakes:');
  });
});

describe('sources', () => {
  it('keeps id, title and area only', () => {
    expect(toPlaybookSource(december)).toEqual({ id: 'c1', title: 'December show fees', area: 'negotiation' });
  });

  it('cleans what comes back from storage', () => {
    expect(cleanPlaybookSources(undefined)).toBeUndefined();
    expect(cleanPlaybookSources([])).toBeUndefined();
    expect(cleanPlaybookSources([{ id: 'c1', title: 'T', area: 'nope' }])).toBeUndefined();
    expect(cleanPlaybookSources([{ id: 'c1', title: 'T', area: 'promotion' }, 'junk'])).toEqual([
      { id: 'c1', title: 'T', area: 'promotion' },
    ]);
    const five = Array.from({ length: 5 }, (_, i) => ({ id: `c${i}`, title: 'T', area: 'promotion' }));
    expect(cleanPlaybookSources(five)).toHaveLength(MAX_CARDS_PER_ANSWER);
  });
});

describe('validateCardInput', () => {
  const good = {
    area: 'negotiation',
    title: '  December show fees ',
    whenText: 'When',
    whatWeDo: 'What',
    why: '',
    inNigeria: '',
    mistakes: '',
    sourceNote: '',
    keywords: [' Promoter ', 'promoter', '', 'December'],
  };

  it('trims, lowercases and dedupes keywords', () => {
    const result = validateCardInput(good);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.title).toBe('December show fees');
      expect(result.value.keywords).toEqual(['promoter', 'december']);
    }
  });

  it('refuses an unknown area, a short title or an over-long part', () => {
    expect(validateCardInput({ ...good, area: 'sales' }).ok).toBe(false);
    expect(validateCardInput({ ...good, title: 'ab' }).ok).toBe(false);
    expect(validateCardInput({ ...good, whatWeDo: 'x'.repeat(601) }).ok).toBe(false);
  });

  it('needs what we do and at least one keyword before it can go live', () => {
    const result = validateCardInput({ ...good, whatWeDo: '' }, { forPublish: true });
    expect(result.ok).toBe(false);
    expect(validateCardInput({ ...good, keywords: [] }, { forPublish: true }).ok).toBe(false);
    expect(validateCardInput(good, { forPublish: true }).ok).toBe(true);
  });
});

describe('validateFeedbackInput', () => {
  it('a thumbs up keeps only the card ids', () => {
    const result = validateFeedbackInput({ kind: 'up', cardIds: ['c1'], question: 'q', answer: 'a', note: 'n' });
    expect(result).toEqual({ ok: true, value: { kind: 'up', cardIds: ['c1'] } });
  });

  it('a thumbs down needs a reason and keeps the question, answer and note', () => {
    expect(validateFeedbackInput({ kind: 'down', cardIds: ['c1'] }).ok).toBe(false);
    const result = validateFeedbackInput({
      kind: 'down',
      cardIds: ['c1', 'c1', 'c2'],
      reason: 'wrong_for_nigeria',
      note: '  Abuja pays less ',
      question: 'Is ₦800k fair?',
      answer: 'Ask for ₦1.2m.',
    });
    expect(result).toEqual({
      ok: true,
      value: {
        kind: 'down',
        cardIds: ['c1', 'c2'],
        reason: 'wrong_for_nigeria',
        note: 'Abuja pays less',
        question: 'Is ₦800k fair?',
        answer: 'Ask for ₦1.2m.',
      },
    });
  });

  it('refuses no cards or too many', () => {
    expect(validateFeedbackInput({ kind: 'up', cardIds: [] }).ok).toBe(false);
    expect(validateFeedbackInput({ kind: 'up', cardIds: ['1', '2', '3', '4', '5', '6'] }).ok).toBe(false);
  });

  it('cuts a long answer rather than refusing it', () => {
    const result = validateFeedbackInput({
      kind: 'down',
      cardIds: ['c1'],
      reason: 'other',
      answer: 'x'.repeat(5000),
    });
    expect(result.ok && result.value.kind === 'down' && result.value.answer?.length).toBe(4000);
  });
});

describe('canPublishPlaybooks', () => {
  it('only the publisher emails can publish', () => {
    expect(canPublishPlaybooks('Oyin@Example.com', 'oyin@example.com, other@example.com')).toBe(true);
    expect(canPublishPlaybooks('team@example.com', 'oyin@example.com')).toBe(false);
  });

  it('nobody publishes when the list is not set', () => {
    expect(canPublishPlaybooks('oyin@example.com', '')).toBe(false);
    expect(canPublishPlaybooks('oyin@example.com', undefined)).toBe(false);
  });
});
