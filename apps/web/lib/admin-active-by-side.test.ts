import { describe, expect, it } from 'vitest';
import {
  buildActiveBySide,
  cameBack,
  lastActiveLabel,
  runLength,
  sideOf,
  trendLine,
  weekLabel,
} from './admin-active-by-side';
import { buildUsageMetrics, type MetricsPerson, type UsageMetricsInput } from './usage-metrics';

// 13:00 in Lagos on Wednesday 7 October 2026; this week started Monday 5 Oct.
const NOW = new Date('2026-10-07T12:00:00.000Z');
const DAY = 24 * 60 * 60 * 1000;

function person(userId: string, role = 'manager', over: Partial<MetricsPerson> = {}): MetricsPerson {
  return {
    userId,
    email: `${userId}@example.com`,
    name: userId,
    role,
    createdAt: '2026-06-01T00:00:00.000Z',
    lastSignInAt: null,
    onboardingCompleted: true,
    ...over,
  };
}

/** An app open `weeksAgo` weeks before now (0 is this week). */
const open = (userId: string, weeksAgo: number, daysEarlier = 0) => ({
  userId,
  at: NOW.getTime() - weeksAgo * 7 * DAY - daysEarlier * DAY,
});

function input(over: Partial<UsageMetricsInput> = {}): UsageMetricsInput {
  return {
    now: NOW,
    people: [],
    presence: [],
    activity: new Map(),
    latestEvents: new Map(),
    appOpens: [],
    releases: [],
    tasks: [],
    teams: [],
    urgansTurns: [],
    aiCost: null,
    waitlistTotal: null,
    hiddenUserIds: new Set(),
    ...over,
  };
}

describe('sideOf', () => {
  it('puts only curator-only accounts on the curator side', () => {
    expect(sideOf('curator')).toBe('curators');
    for (const role of ['manager', 'artist', 'artist-manager', 'team-member', 'viewer', null, '']) {
      expect(sideOf(role)).toBe('team');
    }
  });
});

describe('runLength', () => {
  it('counts the moves in a row that end at the last value', () => {
    expect(runLength([5, 4, 6, 5, 3, 2], 'down')).toBe(3);
    expect(runLength([5, 4, 6, 5, 3, 2], 'up')).toBe(0);
    expect(runLength([1, 2, 2, 3], 'up')).toBe(1);
    expect(runLength([4], 'down')).toBe(0);
  });
});

describe('cameBack', () => {
  const f = false;
  const t = true;
  it('needs 3 weeks in a row ending this week or last week', () => {
    expect(cameBack([f, t, t, t])).toBe(true);
    expect(cameBack([t, t, t, f])).toBe(true);
    expect(cameBack([t, t, t, f, f])).toBe(false);
    expect(cameBack([f, t, f, t, t])).toBe(false);
    expect(cameBack([t, t, f, t, t])).toBe(false);
  });
});

describe('trendLine', () => {
  it('calls out a falling paying side as a warning', () => {
    expect(trendLine({ teamFalling: 6, teamRising: 0, curatorsFalling: 0, curatorsRising: 5 })).toEqual({
      text: 'Artists, managers, labels fell 6 weeks running. Curators rose 5 weeks running.',
      warn: true,
    });
  });
  it('says nothing for a single week', () => {
    expect(trendLine({ teamFalling: 1, teamRising: 0, curatorsFalling: 0, curatorsRising: 1 })).toBeNull();
  });
});

describe('weekLabel and lastActiveLabel', () => {
  it('reads as people say it', () => {
    expect(weekLabel('2026-09-14')).toBe('14 Sep');
    expect(lastActiveLabel(NOW.toISOString(), NOW)).toBe('Today');
    expect(lastActiveLabel(new Date(NOW.getTime() - DAY).toISOString(), NOW)).toBe('Yesterday');
    expect(lastActiveLabel(new Date(NOW.getTime() - 3 * DAY).toISOString(), NOW)).toBe('3 days ago');
  });
});

describe('buildActiveBySide', () => {
  const people = [person('ada'), person('bo', 'artist'), person('cee', 'curator'), person('dee', 'curator'), person('us')];
  const base = input({
    people,
    hiddenUserIds: new Set(['us']),
    appOpens: [
      open('ada', 0),
      open('ada', 1),
      open('ada', 2),
      open('bo', 1),
      open('cee', 0),
      open('cee', 0, 1),
      open('cee', 3),
      open('dee', 4),
      open('us', 0),
    ],
  });

  it('splits each week into the two sides, with the same total as the Metrics chart', () => {
    const split = buildActiveBySide(base, new Set());
    const metrics = buildUsageMetrics(base);
    expect(split.weeks).toHaveLength(12);
    expect(split.weeks.map((week) => week.total)).toEqual(metrics.active.weekly.map((point) => point.value));
    expect(split.weeks[11]).toMatchObject({ weekStart: '2026-10-05', team: 1, curators: 1, total: 2 });
    expect(split.thisWeek).toEqual({ team: 1, curators: 1, total: 2 });
    expect(split.lastWeek).toEqual({ team: 2, curators: 0, total: 2 });
  });

  it('leaves out our own accounts', () => {
    const split = buildActiveBySide(base, null);
    expect(split.weeks.reduce((sum, week) => sum + week.total, 0)).toBe(7);
  });

  it('counts came back per side', () => {
    expect(buildActiveBySide(base, null).cameBack).toEqual({ team: 1, curators: 0 });
  });

  it('lists curators active in the last 14 days, newest first, with a draft email', () => {
    const { curators } = buildActiveBySide(base, null);
    expect(curators.map((curator) => curator.userId)).toEqual(['cee']);
    expect(curators[0].weeksActive).toBe(2);
    expect(curators[0].weekPattern.filter(Boolean)).toHaveLength(2);
    expect(curators[0].lastActiveAt).toBe(NOW.toISOString());
    expect(curators[0].draftHref).toContain('to=cee%40example.com');
  });

  it('counts curators who also run releases on the artist side', () => {
    const split = buildActiveBySide(base, new Set(['bo', 'cee']));
    expect(split.dualActive).toBe(1);
    expect(buildActiveBySide(base, null).dualActive).toBeNull();
  });

  it('works out trends from full weeks only', () => {
    const falling = input({
      people: [person('a'), person('b'), person('c'), person('k', 'curator')],
      appOpens: [
        open('a', 3), open('b', 3), open('c', 3),
        open('a', 2), open('b', 2),
        open('a', 1),
        open('k', 2), open('k', 0),
      ],
    });
    const split = buildActiveBySide(falling, null);
    expect(split.trend.teamFalling).toBe(2);
    expect(split.trend.curatorsRising).toBe(0);
  });
});
