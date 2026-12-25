import { describe, expect, it } from 'vitest';
import { countsAsPlanUse, pendingPlanStart, periodAfterFirstUse, purchasedPeriod } from './plan-start';

const at = (iso: string) => new Date(iso);
const PAID = at('2026-12-25T12:00:00.000Z');
const LIMIT = '2027-01-01T12:00:00.000Z';

const buy = (over: Partial<Parameters<typeof purchasedPeriod>[0]> = {}) =>
  purchasedPeriod({ plan: 'solo', interval: 'monthly', currentStart: null, currentEnd: null, now: PAID, ...over });

describe('purchasedPeriod', () => {
  it('starts 7 days after paying when nobody uses it sooner', () => {
    const { startsAt, endsAt } = buy();
    expect(startsAt.toISOString()).toBe(LIMIT);
    expect(endsAt.toISOString()).toBe('2027-02-01T12:00:00.000Z');
  });

  it('treats a plan that already ended as a fresh start', () => {
    expect(buy({ currentStart: '2026-10-01T00:00:00.000Z', currentEnd: '2026-11-01T00:00:00.000Z' }).startsAt.toISOString()).toBe(LIMIT);
  });

  it('adds a renewal to the end of a running plan, with no wait', () => {
    const { startsAt, endsAt } = buy({ currentStart: '2026-12-01T00:00:00.000Z', currentEnd: '2026-12-30T12:00:00.000Z' });
    expect(startsAt).toEqual(PAID);
    expect(endsAt.toISOString()).toBe('2027-01-30T12:00:00.000Z');
  });

  it('keeps waiting when a second period is bought before the first use', () => {
    const { startsAt, endsAt } = buy({ currentStart: LIMIT, currentEnd: '2027-02-01T12:00:00.000Z', now: at('2026-12-26T12:00:00.000Z') });
    expect(startsAt.toISOString()).toBe(LIMIT);
    expect(endsAt.toISOString()).toBe('2027-03-01T12:00:00.000Z');
  });
});

describe('periodAfterFirstUse', () => {
  const use = (now: string, startedAt: string | null, expiresAt: string | null, interval = 'monthly') =>
    periodAfterFirstUse({ plan: 'solo', interval, startedAt, expiresAt, now: at(now) });

  it('starts the month on the first use', () => {
    const period = use('2026-12-27T09:00:00.000Z', LIMIT, '2027-02-01T12:00:00.000Z');
    expect(period?.startsAt.toISOString()).toBe('2026-12-27T09:00:00.000Z');
    expect(period?.endsAt.toISOString()).toBe('2027-01-27T09:00:00.000Z');
  });

  it('never gives less than one calendar month across February', () => {
    const period = use('2027-01-28T12:00:00.000Z', '2027-02-03T12:00:00.000Z', '2027-03-03T12:00:00.000Z');
    expect(period?.endsAt.toISOString()).toBe('2027-02-28T12:00:00.000Z');
  });

  it('keeps a second month bought while waiting', () => {
    const period = use('2026-12-27T12:00:00.000Z', LIMIT, '2027-03-01T12:00:00.000Z');
    expect(period?.endsAt.toISOString()).toBe('2027-02-24T12:00:00.000Z');
  });

  it('does nothing to a plan that has started', () => {
    expect(use('2027-01-05T12:00:00.000Z', LIMIT, '2027-02-01T12:00:00.000Z')).toBeNull();
    expect(use('2026-12-27T12:00:00.000Z', '2026-12-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z')).toBeNull();
    expect(use('2026-12-27T12:00:00.000Z', null, '2027-01-01T00:00:00.000Z')).toBeNull();
  });
});

it('a plan is waiting only while its start is ahead', () => {
  expect(pendingPlanStart('2027-01-01T12:00:00+00:00', PAID)).toBe(LIMIT);
  expect(pendingPlanStart(LIMIT, at(LIMIT))).toBeNull();
  expect(pendingPlanStart(null, PAID)).toBeNull();
});

it('counts changes as use, never reading or what the app sends by itself', () => {
  expect(countsAsPlanUse('POST', '/api/releases')).toBe(true);
  expect(countsAsPlanUse('PATCH', '/api/tasks/1')).toBe(true);
  expect(countsAsPlanUse('POST', '/api/urgans')).toBe(true);
  expect(countsAsPlanUse('GET', '/api/releases')).toBe(false);
  expect(countsAsPlanUse('POST', '/api/engagement/login-ping')).toBe(false);
  expect(countsAsPlanUse('POST', '/api/push/subscribe')).toBe(false);
  expect(countsAsPlanUse('PATCH', '/api/notifications/read')).toBe(false);
  expect(countsAsPlanUse('POST', '/api/team-chat/release/1/read')).toBe(false);
  expect(countsAsPlanUse('POST', '/api/releases/1/ideas/brief')).toBe(false);
  expect(countsAsPlanUse('POST', '/api/releases/1/ideas')).toBe(true);
});
