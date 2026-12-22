import { describe, expect, it } from 'vitest';
import { isShowPlanTask, isWeeklyReminderDay, lagosDay, stepsThisWeek, weekOf, weeklyMessage, weeklyTag, type WeeklyStep } from './weekly';

const show = { id: 'p1', artistId: 'a1', venue: 'Hard Rock', showDate: '2027-01-03' };
const step = (title: string, dueDay: string, assigneeId: string | null = 'u1'): WeeklyStep => ({ title, dueDay, assigneeId });

describe('the week', () => {
  it('is Monday to Sunday in Lagos', () => {
    expect(weekOf('2026-12-28')).toEqual({ start: '2026-12-28', end: '2027-01-03' });
    expect(weekOf('2027-01-03')).toEqual({ start: '2026-12-28', end: '2027-01-03' });
    expect(weekOf('2026-12-30')).toEqual({ start: '2026-12-28', end: '2027-01-03' });
  });

  it('sends on Monday morning Lagos time, even when it is still Sunday in UTC', () => {
    expect(isWeeklyReminderDay(new Date('2026-12-28T07:00:00Z'))).toBe(true);
    expect(isWeeklyReminderDay(new Date('2026-12-27T23:30:00Z'))).toBe(true);
    expect(isWeeklyReminderDay(new Date('2026-12-27T22:30:00Z'))).toBe(false);
    expect(lagosDay(new Date('2026-12-27T23:30:00Z'))).toBe('2026-12-28');
  });
});

describe('stepsThisWeek', () => {
  it("groups this week's steps by person, soonest first", () => {
    const got = stepsThisWeek(
      show,
      [step('Full run', '2027-01-02'), step('Pick your set', '2026-12-29'), step('Send files', '2026-12-31', 'u2'), step('Later', '2027-01-04')],
      '2026-12-28'
    );
    expect(got.get('u1')?.map((s) => s.title)).toEqual(['Pick your set', 'Full run']);
    expect(got.get('u2')?.map((s) => s.title)).toEqual(['Send files']);
  });

  it("leaves out steps with nobody on them, last week's, and shows that have passed", () => {
    expect(stepsThisWeek(show, [step('Nobody', '2026-12-29', null), step('Old', '2026-12-27')], '2026-12-28').size).toBe(0);
    expect(stepsThisWeek({ ...show, showDate: '2026-12-20' }, [step('X', '2026-12-29')], '2026-12-28').size).toBe(0);
  });
});

describe('weeklyMessage', () => {
  it('names the show, its day and the steps', () => {
    expect(
      weeklyMessage({ ...show, showDate: '2027-01-10' }, [step('Pick your set', '2026-12-29'), step('Full run', '2027-01-02')], '2026-12-28')
    ).toEqual({
      title: 'This week for Hard Rock',
      body: 'Sun 10 Jan · Pick your set (Tue), Full run (Sat)',
    });
  });

  it('says when the show is this week, and folds a long list', () => {
    const many = ['A', 'B', 'C', 'D', 'E'].map((t, i) => step(t, `2026-12-${29 + (i % 3)}`));
    expect(weeklyMessage(show, many, '2026-12-28').body).toBe('Show day is Sun 3 Jan · A (Tue), B (Wed), C (Thu), and 2 more');
  });

  it('uses no em dashes', () => {
    expect(Object.values(weeklyMessage(show, [step('A', '2026-12-29')], '2026-12-28')).join(' ')).not.toMatch(/\u2014/);
  });
});

describe('weeklyTag', () => {
  it('is the same all week, and different next week', () => {
    expect(weeklyTag('p1', '2026-12-28')).toBe(weeklyTag('p1', '2027-01-03'));
    expect(weeklyTag('p1', '2027-01-04')).not.toBe(weeklyTag('p1', '2027-01-03'));
  });
});

describe('isShowPlanTask', () => {
  it('knows a show prep step by its metadata', () => {
    expect(isShowPlanTask({ show_plan: { step: 'pick_set' } })).toBe(true);
    expect(isShowPlanTask({ checklist: {} })).toBe(false);
    expect(isShowPlanTask(null)).toBe(false);
  });
});
