import { describe, expect, it } from 'vitest';
import {
  CAREER_DRAFT_MAX_MS,
  CAREER_STEPS,
  addCareerArtist,
  buildCareerSaves,
  careerInviteMessage,
  careerLoadingLines,
  careerPageNumber,
  careerProgress,
  careerStepBlocker,
  emptyCareerDraft,
  hardestOptions,
  hardestReply,
  nextCareerStep,
  parseCareerDraft,
  previousCareerStep,
  removeCareerArtist,
  rosterPreview,
  rosterSummary,
  careerSaveLine,
  setCareerArtistNext,
  toggleCareerGoing,
  type CareerDraft,
} from '@/lib/career-onboarding';

const TODAY = '2026-12-04';
const NOW = Date.parse('2026-12-04T10:00:00Z');
const draft = (patch: Partial<CareerDraft> = {}): CareerDraft => ({ ...emptyCareerDraft(NOW), ...patch });

describe('the steps', () => {
  it('asks six questions in order, then the account, invites and plan', () => {
    expect(CAREER_STEPS).toEqual(['who', 'artists', 'going', 'hardest', 'next', 'roster']);
    expect(nextCareerStep('who')).toBe('artists');
    expect(nextCareerStep('roster')).toBeNull();
    expect(previousCareerStep('who')).toBeNull();
    expect(careerPageNumber('who')).toBe(1);
    expect(careerPageNumber('save')).toBe(7);
    expect(careerPageNumber('plan')).toBe(9);
    expect(careerProgress('plan')).toBe(100);
  });

  it('needs who, an artist, something going on and the hardest part', () => {
    expect(careerStepBlocker('who', draft(), TODAY)).toBe('Pick one.');
    expect(careerStepBlocker('artists', draft({ who: 'manager' }), TODAY)).toBe('Add at least one artist.');
    expect(careerStepBlocker('artists', draft({ who: 'artist' }), TODAY)).toBe('Add your artist name.');
    expect(careerStepBlocker('going', draft(), TODAY)).toBe('Pick at least one.');
    expect(careerStepBlocker('hardest', draft(), TODAY)).toBe('Pick one.');
    expect(careerStepBlocker('roster', draft(), TODAY)).toBe('');
  });

  it('refuses a day that has passed, and allows no day', () => {
    const passed = setCareerArtistNext(addCareerArtist(draft({ who: 'manager' }), 'Kanmi Gold'), 0, 'music_out', '2026-11-01');
    expect(careerStepBlocker('next', passed, TODAY)).toBe('That day has passed for Kanmi Gold.');
    const noDay = setCareerArtistNext(passed, 0, 'music_out', '');
    expect(careerStepBlocker('next', noDay, TODAY)).toBe('');
  });
});

describe('the roster', () => {
  it('adds artists once each, ignoring case and spaces', () => {
    let next = draft({ who: 'manager' });
    next = addCareerArtist(next, '  Kanmi   Gold ');
    next = addCareerArtist(next, 'kanmi gold');
    next = addCareerArtist(next, 'Tobi Ade');
    expect(next.artists.map((artist) => artist.name)).toEqual(['Kanmi Gold', 'Tobi Ade']);
    expect(removeCareerArtist(next, 0).artists.map((artist) => artist.name)).toEqual(['Tobi Ade']);
  });

  it('keeps exactly one artist for an artist account', () => {
    let next = addCareerArtist(draft({ who: 'artist' }), 'Kanmi');
    next = addCareerArtist(next, 'Kanmi Gold');
    expect(next.artists.map((artist) => artist.name)).toEqual(['Kanmi Gold']);
  });

  it('stops at ten artists', () => {
    let next = draft({ who: 'label' });
    for (let i = 0; i < 12; i += 1) next = addCareerArtist(next, `Artist ${i}`);
    expect(next.artists).toHaveLength(10);
  });

  it('keeps what is going on in the order the page shows it', () => {
    let next = toggleCareerGoing(draft(), 'team');
    next = toggleCareerGoing(next, 'new_music');
    expect(next.going).toEqual(['new_music', 'team']);
    expect(toggleCareerGoing(next, 'team').going).toEqual(['new_music']);
  });
});

describe('what it says back', () => {
  it('answers every hardest part, for an artist and for a manager', () => {
    for (const who of ['artist', 'manager', 'label'] as const) {
      for (const option of hardestOptions(who)) {
        expect(hardestReply(option.value, who).length).toBeGreaterThan(10);
      }
    }
    expect(hardestOptions('artist')[0].label).toBe('I’m doing everything myself');
    expect(hardestOptions('manager')[0].label).toBe('There’s no structure');
  });

  it('never says ship, workspace or an em dash', () => {
    const lines = [
      ...(['artist', 'manager', 'label'] as const).flatMap((who) =>
        hardestOptions(who).flatMap((option) => [option.label, hardestReply(option.value, who)])
      ),
    ];
    for (const line of lines) {
      expect(line).not.toMatch(/—|\bship\b|workspace/i);
    }
  });
});

describe('page 6, the roster in one place', () => {
  it('shows the next three real playbook steps from today, dated from their day', () => {
    const next = setCareerArtistNext(addCareerArtist(draft({ who: 'manager' }), 'Tobi Ade'), 0, 'music_out', '2027-01-29');
    const [entry] = rosterPreview(next, TODAY);
    expect(entry.heading).toBe('Music out · 29 Jan');
    expect(entry.steps).toHaveLength(3);
    expect(entry.steps[0].title).toBe('Lock the master file');
  });

  it('shows what a record holds for new music, and nothing invented for nothing', () => {
    let next = addCareerArtist(draft({ who: 'manager' }), 'Ruby Ink');
    next = addCareerArtist(next, 'Kanmi Gold');
    next = setCareerArtistNext(next, 0, 'new_music');
    const [ruby, kanmi] = rosterPreview(next, TODAY);
    expect(ruby.heading).toBe('The next record');
    expect(kanmi.heading).toBe('Nothing planned yet');
    expect(rosterSummary(next)).toBe('2 artists, 1 thing coming up. Tap a name.');
  });

  it('never repeats the heading for an artist', () => {
    for (const next of ['music_out', 'new_music', 'none'] as const) {
      const solo = setCareerArtistNext(addCareerArtist(draft({ who: 'artist' }), 'Kanmi Gold'), 0, next);
      expect(rosterSummary(solo)).toBe('');
    }
  });
});

describe('save line', () => {
  it('names one artist, counts several, and never shows a blank name', () => {
    expect(careerSaveLine(addCareerArtist(draft({ who: 'artist' }), 'Kanmi Gold'))).toBe(
      'So Kanmi Gold’s plan is here tomorrow, and your team can join you.'
    );
    const two = addCareerArtist(addCareerArtist(draft({ who: 'manager' }), 'Tobi Ade'), 'Ruby Ink');
    expect(careerSaveLine(two)).toBe('So the plan for 2 artists is here tomorrow, and your team can join you.');
    expect(careerSaveLine(draft({ who: 'label' }))).toBe('So your plan is here tomorrow, and your team can join you.');
  });
});

describe('saving', () => {
  it('makes a rollout, a record or just the artist for each', () => {
    let next = draft({ who: 'manager' });
    next = addCareerArtist(next, 'Tobi Ade');
    next = addCareerArtist(next, 'Ruby Ink');
    next = addCareerArtist(next, 'Kanmi Gold');
    next = setCareerArtistNext(next, 0, 'music_out', '2027-01-29');
    next = setCareerArtistNext(next, 1, 'new_music');
    expect(buildCareerSaves(next)).toEqual([
      { kind: 'rollout', artistName: 'Tobi Ade', releaseDate: '2027-01-29' },
      { kind: 'record', artistName: 'Ruby Ink' },
      { kind: 'artist', artistName: 'Kanmi Gold' },
    ]);
    expect(careerLoadingLines(next)[0]).toBe('Adding Tobi Ade, Ruby Ink and Kanmi Gold');
  });

  it('writes the invite in their name with the link at the end', () => {
    const message = careerInviteMessage({ name: 'Kanmi Gold', next: 'new_music', date: '' }, 'https://studio.urganize.co/join/abc');
    expect(message).toBe('Kanmi, I’ve put the next record on Urganize. Your jobs are in it. Tap to join: https://studio.urganize.co/join/abc');
  });
});

describe('the stored answers', () => {
  it('round-trips and cleans what it reads', () => {
    const raw = JSON.stringify({
      v: 1,
      who: 'manager',
      artists: [{ name: ' Kanmi Gold ', next: 'music_out', date: '2027-01-29' }, { name: '' }, { name: 'Tobi', next: 'boo', date: 'x' }],
      going: ['team', 'nope', 'new_music'],
      hardest: 'money',
      step: 'next',
      done: true,
      at: NOW,
    });
    const parsed = parseCareerDraft(raw, NOW);
    expect(parsed?.artists).toEqual([
      { name: 'Kanmi Gold', next: 'music_out', date: '2027-01-29' },
      { name: 'Tobi', next: 'none', date: '' },
    ]);
    expect(parsed?.going).toEqual(['new_music', 'team']);
    expect(parsed?.done).toBe(true);
  });

  it('forgets answers older than a week, and junk', () => {
    const old = JSON.stringify({ ...emptyCareerDraft(NOW - CAREER_DRAFT_MAX_MS - 1) });
    expect(parseCareerDraft(old, NOW)).toBeNull();
    expect(parseCareerDraft('{not json', NOW)).toBeNull();
    expect(parseCareerDraft(JSON.stringify({ v: 2, at: NOW }), NOW)).toBeNull();
  });

  it('is not done without who and an artist', () => {
    const raw = JSON.stringify({ ...emptyCareerDraft(NOW), done: true });
    expect(parseCareerDraft(raw, NOW)?.done).toBe(false);
  });
});
