import { describe, expect, it } from 'vitest';
import { budgetSummary, feedbackLine, formatNaira, projectRowLine, projectTypeLabel, shootDetailLine, shootHeadline, splitsLine, tempoAndKey } from './rows';

describe('projectTypeLabel', () => {
  it('names each type in plain words', () => {
    expect(projectTypeLabel('idea')).toBe('Idea');
    expect(projectTypeLabel('song')).toBe('Song');
    expect(projectTypeLabel('video')).toBe('Music video');
    expect(projectTypeLabel('deal')).toBe('Brand deal');
  });
});

describe('formatNaira', () => {
  it('shortens big amounts the way people say them', () => {
    expect(formatNaira(350_000_000)).toBe('₦3.5M');
    expect(formatNaira(400_000_000)).toBe('₦4M');
    expect(formatNaira(15_000_000)).toBe('₦150k');
    expect(formatNaira(50_000)).toBe('₦500');
    expect(formatNaira(0)).toBe('₦0');
  });
});

const base = { songCount: 0, doneCount: 0, nextSession: null, stage: null, details: {} };

describe('projectRowLine', () => {
  it('says an idea is just an idea', () => {
    expect(projectRowLine({ ...base, type: 'idea' })).toBe('Just an idea');
  });

  it('gives a song its step, songs done and next session', () => {
    expect(projectRowLine({ ...base, type: 'song', stage: 'mixing', songCount: 3, doneCount: 1, nextSession: 'Fri' })).toBe(
      'Mixing · 1 of 3 songs done · next Fri'
    );
    expect(projectRowLine({ ...base, type: 'song', stage: 'writing' })).toBe('Writing · Add the first song');
  });

  it('adds who signed the split when it is known', () => {
    expect(
      projectRowLine({ ...base, type: 'song', stage: 'mixing', songCount: 1, details: { split_signed: 2, split_total: 3 } })
    ).toBe('Mixing · 0 of 1 song done · splits 2 of 3 signed');
  });

  it('gives a video its shoot day and money when known, else its step', () => {
    expect(
      projectRowLine({
        ...base,
        type: 'video',
        stage: 'prep',
        details: { shoot_date: '2026-12-14', budget_kobo: 350_000_000, spent_kobo: 210_000_000 },
      })
    ).toBe('Shoot 14 Dec · ₦2.1M of ₦3.5M spent');
    expect(projectRowLine({ ...base, type: 'video', stage: 'treatment' })).toBe('Treatment');
  });

  it('gives a deal what is due next, else the money, else its step', () => {
    expect(projectRowLine({ ...base, type: 'deal', stage: 'approval', details: { next_due_label: 'Draft reel due tomorrow' } })).toBe(
      'Draft reel due tomorrow'
    );
    expect(projectRowLine({ ...base, type: 'deal', stage: 'live', details: { fee_kobo: 400_000_000, paid_kobo: 200_000_000 } })).toBe(
      'Live · ₦2M of ₦4M paid'
    );
    expect(projectRowLine({ ...base, type: 'deal', stage: 'talks' })).toBe('Talks');
  });
});

describe('tempoAndKey', () => {
  it('says what is known and nothing when nothing is', () => {
    expect(tempoAndKey({ bpm: 114, music_key: 'F# minor' })).toBe('114 · F# minor');
    expect(tempoAndKey({ bpm: 98 })).toBe('98 BPM');
    expect(tempoAndKey({ music_key: 'C major' })).toBe('C major');
    expect(tempoAndKey({})).toBeNull();
  });
});

describe('splitsLine', () => {
  it('needs the number of people before it says anything', () => {
    expect(splitsLine({ split_signed: 2, split_total: 3 })).toBe('2 of 3 signed');
    expect(splitsLine({ split_total: 3 })).toBe('0 of 3 signed');
    expect(splitsLine({ split_signed: 2 })).toBeNull();
    expect(splitsLine({})).toBeNull();
  });
});

describe('feedbackLine', () => {
  it('invites a first share when there is no link', () => {
    expect(feedbackLine(null)).toBe('Send a private link and hear what people really think');
  });
  it('asks for the song when the link is empty', () => {
    expect(feedbackLine({ trackCount: 0, listened: 0, newNotes: 0 })).toBe('Add the song to your link, then send it');
  });
  it('says who listened and what is new', () => {
    expect(feedbackLine({ trackCount: 1, listened: 0, newNotes: 0 })).toBe('Nobody has listened yet');
    expect(feedbackLine({ trackCount: 1, listened: 4, newNotes: 1 })).toBe('4 listened · 1 new note');
    expect(feedbackLine({ trackCount: 2, listened: 6, newNotes: 3 })).toBe('6 listened · 3 new notes');
  });
});

describe('video lines', () => {
  it('says the shoot day and place with what is known', () => {
    expect(shootHeadline({ shoot_date: '2026-12-14', shoot_place: 'Lekki' })).toBe('Shoot 14 Dec, Lekki');
    expect(shootHeadline({ shoot_date: '2026-12-14' })).toBe('Shoot 14 Dec');
    expect(shootHeadline({ shoot_place: 'Lekki' })).toBe('Shoot in Lekki');
    expect(shootHeadline({})).toBeNull();
  });
  it('says the call time and director with what is known', () => {
    expect(shootDetailLine({ call_time: '07:00', director: 'Dami' })).toBe('Call time 07:00 · director: Dami');
    expect(shootDetailLine({ director: 'Dami' })).toBe('director: Dami');
    expect(shootDetailLine({})).toBeNull();
  });
  it('fills the budget bar and caps it when spending goes over', () => {
    expect(budgetSummary({ budget_kobo: 350_000_000, spent_kobo: 210_000_000 })).toEqual({ line: '₦2.1M of ₦3.5M', percent: 60, over: false });
    expect(budgetSummary({ budget_kobo: 100_000_000, spent_kobo: 150_000_000 })).toEqual({ line: '₦1.5M of ₦1M', percent: 100, over: true });
    expect(budgetSummary({ budget_kobo: 100_000_000 })).toEqual({ line: '₦0 of ₦1M', percent: 0, over: false });
    expect(budgetSummary({ spent_kobo: 5 })).toBeNull();
  });
});
