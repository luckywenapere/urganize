import { describe, expect, it } from 'vitest';
import {
  daysBefore,
  debriefPush,
  debriefSummary,
  debriefTag,
  isDebriefMood,
  lessonForShow,
  lessonLead,
  needsDebrief,
  showHasPassed,
} from './debrief';

describe('when the debrief is due', () => {
  it('is due once the show day has passed and the first answer is not in', () => {
    expect(needsDebrief({ show_date: '2026-12-20' }, '2026-12-21')).toBe(true);
    expect(needsDebrief({ show_date: '2026-12-21' }, '2026-12-21')).toBe(false);
    expect(needsDebrief({ show_date: '2026-12-20', debrief_mood: 'great' }, '2026-12-21')).toBe(false);
    expect(needsDebrief({}, '2026-12-21')).toBe(false);
  });

  it('only counts a real mood as answered', () => {
    expect(isDebriefMood('flat')).toBe(true);
    expect(isDebriefMood('amazing')).toBe(false);
    expect(needsDebrief({ show_date: '2026-12-20', debrief_mood: 'amazing' }, '2026-12-21')).toBe(true);
    expect(showHasPassed({ show_date: '2026-12-20' }, '2026-12-25')).toBe(true);
  });
});

describe('debriefSummary', () => {
  it('shrinks to one line, with what worked when they said', () => {
    expect(debriefSummary({ debrief_mood: 'great', debrief_worked: ' The call-and-response ' })).toBe('Great · The call-and-response');
    expect(debriefSummary({ debrief_mood: 'flat' })).toBe('Flat');
    expect(debriefSummary({})).toBeNull();
  });
});

describe('lessonForShow', () => {
  const past = (id: string, show_date: string, debrief_change?: string, venue?: string) => ({
    id,
    details: { show_date, debrief_change, venue },
  });

  it('brings back the most recent earlier show with something to change', () => {
    const lesson = lessonForShow('now', '2027-01-10', [
      past('old', '2026-11-01', 'Shorter intro', 'Quilox'),
      past('recent', '2026-12-20', 'Start with the hit', 'Hard Rock'),
      past('blank', '2026-12-28'),
    ]);
    expect(lesson).toEqual({ showId: 'recent', venue: 'Hard Rock', showDate: '2026-12-20', change: 'Start with the hit' });
  });

  it('never uses this show, a later one, or an empty answer', () => {
    expect(lessonForShow('now', '2027-01-10', [past('now', '2027-01-10', 'x'), past('later', '2027-02-01', 'y'), past('e', '2026-12-01', '  ')])).toBeNull();
  });

  it('works for a show with no day yet', () => {
    expect(lessonForShow('now', null, [past('a', '2026-12-01', 'Bring water')])?.change).toBe('Bring water');
  });

  it('leads with where and when', () => {
    expect(lessonLead({ showId: 'a', venue: 'Hard Rock', showDate: '2026-12-20', change: 'x' })).toBe(
      'Last time at Hard Rock (Sun 20 Dec) you said you would change:'
    );
    expect(lessonLead({ showId: 'a', venue: null, showDate: '2026-12-20', change: 'x' })).toBe('Last time (Sun 20 Dec) you said you would change:');
  });
});

describe('the morning-after push', () => {
  it('names the venue, with no em dashes', () => {
    const push = debriefPush('Hard Rock');
    expect(push.title).toBe('How did Hard Rock go?');
    expect(Object.values(push).join(' ')).not.toMatch(/\u2014/);
    expect(debriefPush(null).title).toBe('How did the show go?');
  });

  it('has one tag per show', () => {
    expect(debriefTag('p1')).toBe('show-debrief-p1');
  });

  it('knows yesterday across a month and a year', () => {
    expect(daysBefore('2027-01-01', 1)).toBe('2026-12-31');
    expect(daysBefore('2026-03-01', 1)).toBe('2026-02-28');
    expect(daysBefore('2027-01-03', 7)).toBe('2026-12-27');
  });
});
