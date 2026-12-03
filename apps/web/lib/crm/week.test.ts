import { describe, expect, it } from 'vitest';
import { biggestDrop, cleanWeekStart, funnel, payingBySource, quietLeads, weekNumbers, weekStartFor, type WeekMove, type WeekPerson } from './week';

const person = (over: Partial<WeekPerson> & { id: string }): WeekPerson => ({
  name: over.id, kind: 'lead', stage: 'new', leadType: null, source: null, ownerUserId: null, createdAt: '2026-11-01T10:00:00Z', lastNoteAt: null, closedReason: null, ...over,
});
const move = (personId: string, fromStage: WeekMove['fromStage'], toStage: WeekMove['toStage'], movedAt: string): WeekMove => ({ personId, fromStage, toStage, movedAt });

// Week of Mon 30 Nov 2026 in Lagos: 29 Nov 23:00 UTC to 6 Dec 23:00 UTC.
const start = '2026-11-29T23:00:00.000Z';
const end = '2026-12-06T23:00:00.000Z';

describe('weekStartFor', () => {
  it('is Monday midnight in Lagos', () => {
    expect(weekStartFor(new Date('2026-12-03T12:00:00Z'))).toBe(start);
    expect(weekStartFor(new Date('2026-11-29T23:30:00Z'))).toBe(start); // Monday 00:30 Lagos
    expect(weekStartFor(new Date('2026-11-29T22:30:00Z'))).toBe('2026-11-22T23:00:00.000Z'); // still Sunday in Lagos
  });
  it('never lets the browser ask for a future week', () => {
    const now = new Date('2026-12-03T12:00:00Z');
    expect(cleanWeekStart('2027-01-04T00:00:00Z', now)).toBe(start);
    expect(cleanWeekStart('nope', now)).toBe(start);
    expect(cleanWeekStart('2026-11-25T10:00:00Z', now)).toBe('2026-11-22T23:00:00.000Z');
  });
});

describe('weekNumbers', () => {
  it('counts new leads by source, and net moves only', () => {
    const people = [
      person({ id: 'a', createdAt: '2026-12-01T09:00:00Z', source: 'waitlist' }),
      person({ id: 'b', createdAt: '2026-12-02T09:00:00Z', source: 'waitlist', stage: 'trial' }),
      person({ id: 'c', stage: 'paying' }),
      person({ id: 'd', stage: 'talking' }),
      person({ id: 'e', stage: 'lost', closedReason: 'Stopped paying' }),
      person({ id: 'f', kind: 'investor', stage: 'committed' }),
    ];
    const moves = [
      move('a', null, 'new', '2026-12-01T09:00:00Z'),
      move('b', null, 'new', '2026-12-02T09:00:00Z'),
      move('b', 'new', 'trial', '2026-12-03T09:00:00Z'), // arrived this week: not a move
      move('c', 'new', 'trial', '2026-11-20T09:00:00Z'),
      move('c', 'trial', 'paying', '2026-12-02T09:00:00Z'),
      move('d', 'talking', 'demo_booked', '2026-12-01T09:00:00Z'),
      move('d', 'demo_booked', 'talking', '2026-12-01T09:05:00Z'), // undone: nets to nothing
      move('e', 'paying', 'lost', '2026-12-04T09:00:00Z'),
      move('f', 'talking', 'committed', '2026-12-04T09:00:00Z'), // investors are not in this view
    ];
    const week = weekNumbers(people, moves, start, end);
    expect(week.newLeads).toBe(2);
    expect(week.bySource).toEqual([{ source: 'waitlist', count: 2 }]);
    expect(week.forward).toBe(1);
    expect(week.back).toBe(1);
    expect(week.moves.map((row) => [row.personId, row.from, row.to])).toEqual([['c', 'trial', 'paying'], ['e', 'paying', 'lost']]);
    expect(week.becamePaying).toEqual(['c']);
    expect(week.trialsStarted).toBe(0);
    expect(week.lost).toEqual([{ personId: 'e', reason: 'Stopped paying' }]);
  });

  it('counts a trial started from an earlier stage', () => {
    const people = [person({ id: 'a', stage: 'trial' })];
    const week = weekNumbers(people, [move('a', 'talking', 'trial', '2026-12-02T09:00:00Z')], start, end);
    expect(week.trialsStarted).toBe(1);
    expect(week.forward).toBe(1);
  });
});

describe('quietLeads', () => {
  it('lists open leads with no note for 14 days, not paying, closed or unowned new ones', () => {
    const now = new Date('2026-12-03T12:00:00Z');
    const people = [
      person({ id: 'a', stage: 'talking', lastNoteAt: '2026-11-14T12:00:00Z' }),
      person({ id: 'b', stage: 'talking', lastNoteAt: '2026-11-25T12:00:00Z' }),
      person({ id: 'c', stage: 'paying', lastNoteAt: '2026-10-01T12:00:00Z' }),
      person({ id: 'd', stage: 'lost', lastNoteAt: '2026-10-01T12:00:00Z' }),
      person({ id: 'e', stage: 'new', lastNoteAt: '2026-10-01T12:00:00Z' }),
      person({ id: 'g', stage: 'new', ownerUserId: 'u1', lastNoteAt: '2026-11-10T12:00:00Z' }),
    ];
    expect(quietLeads(people, now).map((row) => [row.person.id, row.days])).toEqual([['g', 23], ['a', 19]]);
  });
});

describe('funnel and biggestDrop', () => {
  const now = new Date('2026-12-03T12:00:00Z');
  const moves: WeekMove[] = [];
  const people: WeekPerson[] = [];
  // Five reach Demo booked; one moves on to Trial. Four reach Talking; all reach Demo booked.
  for (const id of ['a', 'b', 'c', 'd', 'e']) {
    people.push(person({ id, stage: id === 'a' ? 'trial' : 'demo_booked' }));
    moves.push(move(id, 'new', 'talking', '2026-11-01T09:00:00Z'));
    moves.push(move(id, 'talking', 'demo_booked', '2026-11-11T09:00:00Z'));
  }
  moves.push(move('a', 'demo_booked', 'trial', '2026-11-20T09:00:00Z'));

  it('finds the step where fewest move on', () => {
    expect(biggestDrop(people, moves, now)).toEqual({ from: 'demo_booked', to: 'trial', reached: 5, movedOn: 1 });
  });

  it('gives the middle wait for stays that ended in the last 30 days', () => {
    const steps = funnel(people, moves, now);
    expect(steps.find((step) => step.stage === 'talking')).toEqual({ stage: 'talking', open: 0, medianDays: 10 });
    expect(steps.find((step) => step.stage === 'demo_booked')).toEqual({ stage: 'demo_booked', open: 4, medianDays: 9 });
    expect(steps.find((step) => step.stage === 'paying')?.medianDays).toBeNull();
  });

  it('says nothing with fewer than three', () => {
    expect(biggestDrop(people.slice(0, 2), moves.filter((m) => m.personId === 'a' || m.personId === 'b'), now)).toBeNull();
  });
});

describe('payingBySource', () => {
  it('groups paying leads', () => {
    const people = [person({ id: 'a', stage: 'paying', source: 'introduction' }), person({ id: 'b', stage: 'paying', source: 'introduction' }), person({ id: 'c', stage: 'paying' })];
    expect(payingBySource(people)).toEqual([{ source: 'introduction', count: 2 }, { source: null, count: 1 }]);
  });
});
