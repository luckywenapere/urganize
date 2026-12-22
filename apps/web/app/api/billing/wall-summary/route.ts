import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser, createAdminClient } from '@/app/api/releases/_shared';
import { isHardPaywallEnabled } from '@/lib/team-billing';
import { getTeamAccessForUser } from '@/lib/team-billing-server';
import { countTeamSeats } from '@/lib/seats-server';
import { countWorkspaceArtists } from '@/lib/artists-server';
import { countActiveReleases } from '@/lib/release-cap-server';
import { isOnboardingPersona } from '@/lib/onboarding';
import { INACTIVE_RELEASE_STATUSES } from '@/lib/release-activity';
import { resolveBillingInterval } from '@/lib/billing-plans';
import { quotePlanChange } from '@/lib/plan-change';
import { PRICING_TIER_ORDER, isPricingTierId, type PricingTierId } from '@urganize/pricing';
import {
  isPlanWallV2Enabled,
  pickWallRelease,
  type WallUpgradeQuote,
  type WallV2Facts,
} from '@/lib/plan-wall-v2';

// GET /api/billing/wall-summary: the three numbers the billing wall shows, so a team
// deciding whether to pay is told what is already theirs ("12 rollouts, 111
// activities and 4 teammates").
//
// OPEN route (getAuthenticatedUser, not the gate), like /api/billing/track: by
// definition the caller is walled, so a gated route would be unreachable. The team is
// resolved from the signed-in user and never from the request, so nobody can ask
// about a team they do not belong to. Counts only, never names or titles.
//
// It also sends what the wall needs to pick the ONE plan it shows (#1258): how
// many artists, people and rollouts in progress the team has, and who the
// signed-in person said they are at sign-up.
//
// Every count fails to null on its own, and the wall then says nothing rather than
// guessing, so a database blip costs a sentence and never the page.

async function count(run: () => PromiseLike<{ count: number | null; error: unknown }>): Promise<number | null> {
  try {
    const { count: value, error } = await run();
    return error ? null : (value ?? 0);
  } catch {
    return null;
  }
}

async function readPersona(
  admin: NonNullable<ReturnType<typeof createAdminClient>>,
  userId: string
): Promise<string | null> {
  try {
    const { data, error } = await admin.from('profiles').select('onboarding_persona').eq('id', userId).maybeSingle();
    if (error || !data) return null;
    const value = (data as { onboarding_persona?: unknown }).onboarding_persona;
    return isOnboardingPersona(value) ? value : null;
  } catch {
    return null;
  }
}

/** Plan wall v2 (#1612): the team's next rollout, when its plan ended, and
 *  what moving up costs today. Reads only. Any failure leaves a fact out and
 *  the wall falls back to its plain words. */
async function readWallV2Facts(
  admin: NonNullable<ReturnType<typeof createAdminClient>>,
  ownerUserId: string,
  callerIsOwner: boolean,
  now: Date
): Promise<WallV2Facts> {
  const facts: WallV2Facts = {};
  try {
    const { data } = await admin
      .from('releases')
      .select('id, title, release_date, created_at')
      .eq('owner_user_id', ownerUserId)
      .is('deleted_at', null)
      .not('status', 'in', `(${INACTIVE_RELEASE_STATUSES.join(',')})`)
      .order('created_at', { ascending: false })
      .limit(50);
    const picked = pickWallRelease(data ?? [], now);
    if (picked) {
      const [stepsTotal, stepsOpen] = await Promise.all([
        count(() =>
          admin.from('tasks').select('id', { count: 'exact', head: true }).eq('release_id', picked.id).neq('status', 'cancelled')
        ),
        count(() =>
          admin
            .from('tasks')
            .select('id', { count: 'exact', head: true })
            .eq('release_id', picked.id)
            .not('status', 'in', '(done,cancelled)')
        ),
      ]);
      facts.nextRelease = { id: picked.id, title: picked.title, releaseDate: picked.release_date, stepsTotal, stepsOpen };
    }
  } catch {
    // The headline has a line for a team with no rollout.
  }

  try {
    const { data: subscription } = await admin
      .from('subscriptions')
      .select('plan, billing_interval, expires_at, amount')
      .eq('user_id', ownerUserId)
      .maybeSingle();
    if (subscription) {
      const interval = resolveBillingInterval({ plan: subscription.plan, storedInterval: subscription.billing_interval });
      facts.planInterval = interval;
      const endsAt = subscription.expires_at ? new Date(subscription.expires_at) : null;
      if (endsAt && !Number.isNaN(endsAt.getTime()) && endsAt.getTime() <= now.getTime()) {
        facts.planEndedAt = endsAt.toISOString();
      }
      // The price of moving up is the owner's to see: only the owner can do it.
      if (callerIsOwner && isPricingTierId(subscription.plan)) {
        const quotes: Partial<Record<PricingTierId, WallUpgradeQuote>> = {};
        const rank = PRICING_TIER_ORDER.indexOf(subscription.plan);
        for (const tier of PRICING_TIER_ORDER.slice(rank + 1)) {
          const quote = quotePlanChange({
            currentPlan: subscription.plan,
            currentInterval: interval,
            targetTier: tier,
            targetInterval: interval,
            periodEndsAt: subscription.expires_at,
            currentPaidMinorUnit: subscription.amount,
            now,
          });
          if (quote.kind === 'upgrade') {
            quotes[tier] = {
              amount: Math.round(quote.amountMinorUnit / 100),
              daysRemaining: quote.daysRemaining,
              periodEndsAt: quote.periodEndsAt,
            };
          }
        }
        facts.upgradeQuotes = quotes;
      }
    }
  } catch {
    // No quote: the wall states the rule and names no amount.
  }
  return facts;
}

export async function GET(request: NextRequest) {
  if (!isHardPaywallEnabled()) {
    return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  }
  const auth = await getAuthenticatedUser(request);
  if ('error' in auth) return auth.error;

  const empty = { rollouts: null, activities: null, teammates: null, artists: null, seats: null, activeReleases: null, persona: null };
  const admin = createAdminClient(auth.supabaseUrl);
  if (!admin) return NextResponse.json(empty);

  const team = await getTeamAccessForUser(auth.user.id, auth.user.email);
  if (!team.primaryWorkspaceId || !team.ownerUserId) return NextResponse.json(empty);

  const ownerUserId = team.ownerUserId;
  const [rollouts, activities, seats, artists, activeReleases, persona, v2] = await Promise.all([
    count(() =>
      admin
        .from('releases')
        .select('id', { count: 'exact', head: true })
        .eq('owner_user_id', team.ownerUserId as string)
        .is('deleted_at', null)
    ),
    count(() =>
      admin
        .from('tasks')
        .select('id', { count: 'exact', head: true })
        .eq('workspace_id', team.primaryWorkspaceId as string)
    ),
    countTeamSeats(admin, team.primaryWorkspaceId),
    countWorkspaceArtists(admin, team.primaryWorkspaceId),
    countActiveReleases(admin, ownerUserId),
    readPersona(admin, auth.user.id),
    isPlanWallV2Enabled() ? readWallV2Facts(admin, ownerUserId, auth.user.id === ownerUserId, new Date()) : null,
  ]);

  return NextResponse.json({
    rollouts,
    activities,
    // Seats include the owner; a "teammate" is everyone else.
    teammates: seats === null ? null : Math.max(0, seats - 1),
    artists,
    seats,
    activeReleases,
    persona,
    ...(v2 ? { v2 } : {}),
  });
}
