import { describe, expect, it } from 'vitest';
import { SHOW_CAREER_STAGES, SHOW_CROWDS, SHOW_ROOMS, SHOW_SETUPS, SHOW_SLOTS, SHOW_STYLES } from './playbook';
import {
  SHOW_QUESTIONS,
  answerLabel,
  countdownLabel,
  daysUntil,
  nextShowQuestion,
  setLengthLine,
  showDayLabel,
} from './questions';

describe('SHOW_QUESTIONS', () => {
  it('offers every playbook tag as an answer, and nothing else', () => {
    const want: Record<string, readonly string[]> = {
      crowd: SHOW_CROWDS,
      room: SHOW_ROOMS,
      setup: SHOW_SETUPS,
      slot: SHOW_SLOTS,
      career_stage: SHOW_CAREER_STAGES,
      style: SHOW_STYLES,
    };
    for (const q of SHOW_QUESTIONS) expect(q.options.map((o) => o.value)).toEqual([...want[q.key]]);
  });

  it('uses no em dashes', () => {
    const words = SHOW_QUESTIONS.flatMap((q) => [q.question, ...q.options.map((o) => o.label)]).join(' ');
    expect(words).not.toMatch(/\u2014/);
  });
});

describe('nextShowQuestion', () => {
  it('asks the show facts first, then the artist', () => {
    expect(nextShowQuestion({})?.key).toBe('crowd');
    expect(nextShowQuestion({ crowd: 'fans', room: 'club', setup: 'dj', slot: 'support' })?.key).toBe('career_stage');
  });
  it('is done once everything is answered', () => {
    expect(
      nextShowQuestion({ crowd: 'fans', room: 'club', setup: 'dj', slot: 'support', career_stage: 'beginner', style: 'rage' })
    ).toBeNull();
  });
});

describe('labels', () => {
  it('names an answer', () => {
    expect(answerLabel('crowd', 'strangers')).toBe('New to you');
    expect(answerLabel('crowd', 'nobody')).toBeNull();
  });
  it('says the day', () => {
    expect(showDayLabel('2026-12-20')).toBe('Sun 20 Dec');
  });
  it('counts down', () => {
    expect(daysUntil('2026-12-20', '2026-12-18')).toBe(2);
    expect(countdownLabel('2026-12-18', '2026-12-18')).toBe('Tonight');
    expect(countdownLabel('2026-12-19', '2026-12-18')).toBe('Tomorrow');
    expect(countdownLabel('2026-12-25', '2026-12-18')).toBe('In 7 days');
    expect(countdownLabel('2027-01-15', '2026-12-18')).toBe('In 4 weeks');
    expect(countdownLabel('2026-12-17', '2026-12-18')).toBeNull();
  });
  it('says the set length', () => {
    expect(setLengthLine(30)).toBe('30 min set · about 7 songs');
    expect(setLengthLine(null)).toBeNull();
  });
});
