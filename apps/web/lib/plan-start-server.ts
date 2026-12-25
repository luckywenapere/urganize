// Starts a bought plan on its first use (2026-12-25). Server only. The rule and
// how it is stored: lib/plan-start.ts.
import type { Db } from '@/lib/supabase/database';
import type { RecurringPlanId } from '@/lib/billing-plans';
import { countsAsPlanUse, periodAfterFirstUse } from '@/lib/plan-start';
import { invalidateSubscriptionSnapshot } from '@/lib/subscription-access';
import { isHardPaywallEnabled } from '@/lib/team-billing';
import { getTeamAccessForUser, invalidateTeamAccess } from '@/lib/team-billing-server';

/**
 * Pulls the owner's paid dates forward to now. Conditional on both dates it
 * read, so of two first uses at once only one moves it, and a second payment
 * landing in between is never overwritten. A plan cancelled or paused while it
 * waited keeps the end date that team was told.
 */
export async function startPlanOnFirstUse(admin: Db, ownerUserId: string, now = new Date()): Promise<boolean> {
  const read = await admin
    .from('subscriptions')
    .select('plan,billing_interval,status,started_at,expires_at')
    .eq('user_id', ownerUserId)
    .maybeSingle();
  const row = read.data as {
    plan: string | null;
    billing_interval: string | null;
    status: string | null;
    started_at: string | null;
    expires_at: string | null;
  } | null;
  if (read.error || !row?.plan || !row.started_at || !row.expires_at || row.status !== 'active') return false;
  const period = periodAfterFirstUse({
    plan: row.plan as RecurringPlanId,
    interval: row.billing_interval,
    startedAt: row.started_at,
    expiresAt: row.expires_at,
    now,
  });
  if (!period) return false;
  const moved = await admin
    .from('subscriptions')
    .update({
      started_at: period.startsAt.toISOString(),
      expires_at: period.endsAt.toISOString(),
      updated_at: now.toISOString(),
    })
    .eq('user_id', ownerUserId)
    .eq('status', 'active')
    .eq('started_at', row.started_at)
    .eq('expires_at', row.expires_at)
    .select('id');
  if (moved.error) console.error('[plan-start] plan not started', moved.error.message);
  invalidateSubscriptionSnapshot(ownerUserId);
  invalidateTeamAccess(ownerUserId);
  return !moved.error && (moved.data ?? []).length > 0;
}

/**
 * Called once a request has passed the gate. Costs a cached lookup unless the
 * team's plan is waiting for its first use. Never throws and never blocks the
 * request: if it fails, the next change tries again and the 7-day limit holds.
 */
export async function notePlanUse(
  admin: Db | null,
  input: { userId: string; email?: string | null; method: string; pathname: string }
): Promise<void> {
  if (!admin || !isHardPaywallEnabled() || !countsAsPlanUse(input.method, input.pathname)) return;
  try {
    const team = await getTeamAccessForUser(input.userId, input.email);
    if (!team.planStartsAt || !team.ownerUserId) return;
    await startPlanOnFirstUse(admin, team.ownerUserId);
    invalidateTeamAccess(input.userId);
  } catch (error) {
    console.error('[plan-start] first use not noted', error instanceof Error ? error.message : error);
  }
}
