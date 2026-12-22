import { describe, expect, it } from 'vitest';
import { describeScheduleCard } from './schedule-card';

// Oyin, 18 Dec 2026 (#1614): the assistant asks "Yes, do it?" before it sets
// or moves a release day, by tap, typing or voice. This is the card's words.

describe('describeScheduleCard', () => {
  it('asks before setting a first release day, and says the plan is built from it', () => {
    expect(describeScheduleCard({ title: 'Sunday Light', releaseDate: null }, '2027-03-19', 0)).toEqual({
      ok: true,
      title: 'Set the release day for "Sunday Light" to Fri 19 Mar 2027?',
      detail: 'Your plan is built from this day.',
      confirmLabel: 'Yes, do it',
    });
  });

  it('says the activities move with a release day that changes', () => {
    const card = describeScheduleCard({ title: 'Sunday Light', releaseDate: '2027-03-19' }, '2027-04-02', 42);
    expect(card).toMatchObject({
      title: 'Move "Sunday Light" from Fri 19 Mar 2027 to Fri 2 Apr 2027?',
      detail: 'Its 42 activities move with it.',
    });
    expect(describeScheduleCard({ title: 'X', releaseDate: '2027-03-19' }, '2027-04-02', 1)).toMatchObject({
      detail: 'Its 1 activity moves with it.',
    });
  });

  it('does not ask to set the day it already has', () => {
    expect(describeScheduleCard({ title: 'Sunday Light', releaseDate: '2027-03-19T00:00:00Z' }, '2027-03-19', 3)).toEqual({
      ok: false,
      summary: 'The release day is already Fri 19 Mar 2027. Nothing to change.',
    });
  });

  it('uses no dashes in its words', () => {
    const card = describeScheduleCard({ title: 'A', releaseDate: '2027-03-19' }, '2027-04-02', 2);
    expect(JSON.stringify(card)).not.toMatch(/—|–/);
  });
});
