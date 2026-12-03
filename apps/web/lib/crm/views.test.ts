import { describe, expect, it } from 'vitest';
import {
  autoStageFor,
  buildToday,
  dueLabel,
  findDuplicates,
  initials,
  isLagosWeekday,
  lagosToday,
  quietDays,
  readRound,
  reminderFor,
  roundTotals,
  shortMoney,
  type FollowupRow,
} from './views';

const fu = (over: Partial<FollowupRow> & { id: string }): FollowupRow => ({
  personId: 'p1',
  title: 'Call',
  dueOn: '2026-12-03',
  dueTime: null,
  assigneeUserId: 'me',
  doneAt: null,
  ...over,
});

describe('Lagos days', () => {
  it('rolls over at midnight Lagos, not UTC', () => {
    expect(lagosToday(new Date('2026-12-03T23:30:00Z'))).toBe('2026-12-04');
  });
  it('knows weekdays', () => {
    expect(isLagosWeekday(new Date('2026-12-07T07:00:00Z'))).toBe(true); // Monday
    expect(isLagosWeekday(new Date('2026-12-05T07:00:00Z'))).toBe(false); // Saturday
  });
});

describe('buildToday', () => {
  it('puts mine first, latest due first, and leaves out future and done', () => {
    const rows = [
      fu({ id: 'a', dueOn: '2026-12-03', dueTime: '11:00' }),
      fu({ id: 'b', dueOn: '2026-11-28' }),
      fu({ id: 'c', dueOn: '2026-12-04' }),
      fu({ id: 'd', doneAt: '2026-12-02T00:00:00Z' }),
      fu({ id: 'e', assigneeUserId: 'tobi' }),
    ];
    const today = buildToday(rows, 'me', '2026-12-03');
    expect(today.mine.map((r) => r.id)).toEqual(['b', 'a']);
    expect(today.mine[0].lateDays).toBe(5);
    expect(today.team.map((r) => r.id)).toEqual(['e']);
  });

  it('labels due times', () => {
    expect(dueLabel({ dueOn: '2026-11-28', dueTime: null }, '2026-12-03')).toBe('5 days late');
    expect(dueLabel({ dueOn: '2026-12-03', dueTime: '11:00' }, '2026-12-03')).toBe('11:00');
    expect(dueLabel({ dueOn: '2026-12-02', dueTime: null }, '2026-12-03')).toBe('1 day late');
  });
});

describe('quietDays', () => {
  const now = new Date('2026-12-20T12:00:00Z');
  it('flags an open person with no note in 14 days', () => {
    expect(quietDays({ stage: 'talking', lastNoteAt: '2026-12-01T12:00:00Z', createdAt: '2026-11-01T00:00:00Z' }, now)).toBe(19);
    expect(quietDays({ stage: 'talking', lastNoteAt: '2026-12-10T12:00:00Z', createdAt: '2026-11-01T00:00:00Z' }, now)).toBeNull();
  });
  it('never flags closed or paying people', () => {
    expect(quietDays({ stage: 'lost', lastNoteAt: null, createdAt: '2026-01-01T00:00:00Z' }, now)).toBeNull();
    expect(quietDays({ stage: 'paying', lastNoteAt: null, createdAt: '2026-01-01T00:00:00Z' }, now)).toBeNull();
    expect(quietDays({ stage: 'new', lastNoteAt: null, createdAt: '2026-01-01T00:00:00Z', ownerUserId: null }, now)).toBeNull();
    expect(quietDays({ stage: 'new', lastNoteAt: null, createdAt: '2026-11-01T00:00:00Z', ownerUserId: 'u1' }, now)).toBe(49);
  });
});

describe('the round', () => {
  it('adds committed and due diligence amounts', () => {
    const totals = roundTotals(
      [
        { kind: 'investor', stage: 'committed', amountUsd: 35000 },
        { kind: 'investor', stage: 'committed', amountUsd: 25000 },
        { kind: 'investor', stage: 'due_diligence', amountUsd: 40000 },
        { kind: 'investor', stage: 'passed', amountUsd: 50000 },
        { kind: 'lead', stage: 'paying', amountUsd: 999 },
      ],
      250000
    );
    expect(totals).toEqual({ committedUsd: 60000, committedCount: 2, diligenceUsd: 40000, percent: 24 });
  });
  it('shows dollars or naira', () => {
    expect(shortMoney(60000, 'USD', 1500)).toBe('$60k');
    expect(shortMoney(60000, 'NGN', 1500)).toBe('₦90m');
    expect(shortMoney(60000, 'NGN', null)).toBe('$60k');
  });
  it('reads a stored round safely', () => {
    expect(readRound(null).targetUsd).toBe(0);
    expect(readRound({ label: 'Seed', targetUsd: 250000 })).toEqual({ label: 'Seed', targetUsd: 250000 });
  });
});

describe('autoStageFor', () => {
  it('moves a lead forward to Trial or Paying from their team', () => {
    expect(autoStageFor('lead', 'talking', 'trial')).toBe('trial');
    expect(autoStageFor('lead', 'trial', 'paid')).toBe('paying');
  });
  it('never moves backwards, closed people, or non-leads', () => {
    expect(autoStageFor('lead', 'paying', 'trial')).toBeNull();
    expect(autoStageFor('lead', 'lost', 'paid')).toBeNull();
    expect(autoStageFor('investor', 'talking', 'paid')).toBeNull();
    expect(autoStageFor('lead', 'talking', 'walled')).toBeNull();
  });
});

describe('findDuplicates', () => {
  it('pairs shared emails and phones, skipping dismissed pairs', () => {
    const people = [
      { id: 'b', email: 'ada@k.ng', phone: '+2348021234567' },
      { id: 'a', email: null, phone: '+2348021234567' },
      { id: 'c', email: 'ada@k.ng', phone: null },
    ];
    expect(findDuplicates(people, new Set())).toEqual([
      { a: 'b', b: 'c', why: 'email' },
      { a: 'a', b: 'b', why: 'phone' },
    ]);
    expect(findDuplicates(people, new Set(['a:b']))).toHaveLength(1);
  });
});

describe('reminderFor', () => {
  it('says nothing when nothing of mine is due', () => {
    expect(reminderFor([fu({ id: 'a', assigneeUserId: 'tobi' })], 'me', '2026-12-03', () => 'Seyi Martins')).toBeNull();
  });
  it('leads with today, then counts the rest', () => {
    const rows = [fu({ id: 'a', title: 'Demo with Seyi', dueTime: '11:00' }), fu({ id: 'b', dueOn: '2026-11-28', title: 'Send numbers' })];
    expect(reminderFor(rows, 'me', '2026-12-03', () => 'Seyi Martins')).toEqual({
      count: 2,
      title: '2 follow-ups today',
      body: 'Demo with Seyi, and 1 more',
    });
  });
});

describe('initials', () => {
  it('takes first and last', () => {
    expect(initials('Seyi Martins')).toBe('SM');
    expect(initials('Dayo')).toBe('DA');
  });
});
