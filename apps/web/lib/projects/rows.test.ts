import { describe, expect, it } from 'vitest';
import { formatNaira, projectRowLine, projectTypeLabel } from './rows';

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
