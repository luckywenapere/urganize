import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const team = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('@/lib/team-billing-server', () => ({
  getTeamAccessForUser: async () => team.value,
  invalidateTeamAccess: vi.fn(),
}));

import { notePlanUse, startPlanOnFirstUse } from './plan-start-server';

type Row = Record<string, unknown>;

/** One subscriptions row; an update applies only when every eq matches. */
function fakeAdmin(row: Row, beforeUpdate?: () => void) {
  const reads = { count: 0 };
  const admin = {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => {
            reads.count += 1;
            return { data: { ...row }, error: null };
          },
        }),
      }),
      update: (patch: Row) => {
        const filters: Array<[string, unknown]> = [];
        const chain = {
          eq: (key: string, value: unknown) => {
            filters.push([key, value]);
            return chain;
          },
          select: async () => {
            beforeUpdate?.();
            const hit = filters.every(([key, value]) => row[key] === value);
            if (hit) Object.assign(row, patch);
            return { data: hit ? [{ id: 'sub' }] : [], error: null };
          },
        };
        return chain;
      },
    }),
  };
  return { admin: admin as never, reads };
}

const waiting = (): Row => ({
  user_id: 'owner',
  plan: 'solo',
  billing_interval: 'monthly',
  status: 'active',
  started_at: '2027-01-01T12:00:00+00:00',
  expires_at: '2027-02-01T12:00:00+00:00',
});
const USED = new Date('2026-12-27T09:00:00.000Z');

describe('startPlanOnFirstUse', () => {
  it('moves the paid month to the first use, once', async () => {
    const row = waiting();
    const { admin } = fakeAdmin(row);
    expect(await startPlanOnFirstUse(admin, 'owner', USED)).toBe(true);
    expect(row).toMatchObject({ started_at: '2026-12-27T09:00:00.000Z', expires_at: '2027-01-27T09:00:00.000Z' });
    expect(await startPlanOnFirstUse(admin, 'owner', new Date('2026-12-28T09:00:00.000Z'))).toBe(false);
    expect(row.expires_at).toBe('2027-01-27T09:00:00.000Z');
  });

  it('changes nothing when someone else moved it first', async () => {
    const row = waiting();
    const { admin } = fakeAdmin(row, () => {
      row.started_at = '2026-12-27T08:59:59.000Z';
    });
    expect(await startPlanOnFirstUse(admin, 'owner', USED)).toBe(false);
    expect(row.expires_at).toBe('2027-02-01T12:00:00+00:00');
  });
});

describe('startPlanOnFirstUse leaves alone', () => {
  it('a second month paid for at the same moment', async () => {
    const row = waiting();
    const { admin } = fakeAdmin(row, () => {
      row.expires_at = '2027-03-01T12:00:00+00:00';
    });
    expect(await startPlanOnFirstUse(admin, 'owner', USED)).toBe(false);
    expect(row.expires_at).toBe('2027-03-01T12:00:00+00:00');
  });

  it('a plan cancelled or paused while it waited', async () => {
    const row: Row = { ...waiting(), status: 'cancelled' };
    expect(await startPlanOnFirstUse(fakeAdmin(row).admin, 'owner', USED)).toBe(false);
    expect(row.expires_at).toBe('2027-02-01T12:00:00+00:00');
  });
});

describe('notePlanUse', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_FEATURE_HARD_PAYWALL', 'true');
    vi.useFakeTimers({ now: USED });
    team.value = { ownerUserId: 'owner', planStartsAt: '2027-01-01T12:00:00.000Z' };
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });
  const change = { userId: 'teammate', method: 'POST', pathname: '/api/tasks' };

  it("starts the owner's plan on a teammate's first change", async () => {
    const row = waiting();
    await notePlanUse(fakeAdmin(row).admin, change);
    expect(row.started_at).toBe(USED.toISOString());
  });

  it('leaves the plan waiting when someone only looks around', async () => {
    const row = waiting();
    await notePlanUse(fakeAdmin(row).admin, { ...change, method: 'GET' });
    expect(row).toEqual(waiting());
  });

  it('reads nothing for a plan that has started', async () => {
    team.value = { ownerUserId: 'owner', planStartsAt: null };
    const { admin, reads } = fakeAdmin(waiting());
    await notePlanUse(admin, change);
    expect(reads.count).toBe(0);
  });
});
