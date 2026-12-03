import { describe, expect, it } from 'vitest';
import { byRisk, teamHealth } from './health';

const now = new Date('2026-12-03T12:00:00Z');
const daysAgo = (n: number) => new Date(now.getTime() - n * 864e5).toISOString();
const inDays = (n: number) => new Date(now.getTime() + n * 864e5).toISOString();

describe('teamHealth', () => {
  it('follows the approved rules', () => {
    expect(teamHealth({ lastActiveAt: daysAgo(2), renewsAt: inDays(3), state: 'paid' }, now).level).toBe('healthy');
    expect(teamHealth({ lastActiveAt: daysAgo(7), renewsAt: null, state: 'paid' }, now).level).toBe('healthy');
    expect(teamHealth({ lastActiveAt: daysAgo(8), renewsAt: inDays(20), state: 'paid' }, now).level).toBe('quiet');
    expect(teamHealth({ lastActiveAt: daysAgo(21), renewsAt: null, state: 'paid' }, now)).toMatchObject({ level: 'at_risk', why: 'Quiet for 21 days' });
    expect(teamHealth({ lastActiveAt: daysAgo(10), renewsAt: inDays(5), state: 'paid' }, now)).toMatchObject({ level: 'at_risk', why: 'Renews in 5 days, quiet for 10' });
    expect(teamHealth({ lastActiveAt: daysAgo(1), renewsAt: null, state: 'grace' }, now)).toMatchObject({ level: 'at_risk', why: 'A payment failed' });
    expect(teamHealth({ lastActiveAt: null, renewsAt: null, state: 'paid' }, now).level).toBe('at_risk');
  });

  it('sorts most at risk first, then longest quiet', () => {
    const rows = [
      { id: 'h', health: teamHealth({ lastActiveAt: daysAgo(1), renewsAt: null, state: 'paid' }, now) },
      { id: 'q', health: teamHealth({ lastActiveAt: daysAgo(10), renewsAt: null, state: 'paid' }, now) },
      { id: 'r1', health: teamHealth({ lastActiveAt: daysAgo(22), renewsAt: null, state: 'paid' }, now) },
      { id: 'r2', health: teamHealth({ lastActiveAt: daysAgo(30), renewsAt: null, state: 'paid' }, now) },
    ];
    expect(byRisk(rows).map((row) => row.id)).toEqual(['r2', 'r1', 'q', 'h']);
  });
});
