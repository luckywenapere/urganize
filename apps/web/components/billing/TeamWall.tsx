'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button, Card, Logo } from '@urganize/ui';
import {
  PRICING_TIER_ORDER,
  formatTierFromPrice,
  SALES_CONTACT_EMAIL,
  SALES_WHATSAPP_URL,
  DEFAULT_SELLING_INTERVAL,
  INTRO_MONTHS,
  formatPlanCyclePrice,
  getIntroPrice,
  getPlan,
  getTier,
  formatMoney,
  getTierPriceIn,
  isSellableInterval,
  type BillingInterval,
  type PricingTierId,
} from '@urganize/pricing';
import { AlertTriangle, CheckCircle2, MessageCircle } from '@/components/icons';
import { useAuthStore } from '@/lib/auth-store';
import { HOME_PATH } from '@/lib/home-path';
import { supabase } from '@/lib/supabase/client';
import { errorMessage } from '@/lib/errors';
import { FounderOffer } from '@/components/billing/FounderOffer';
import { isIOSApp, isNativePlatform } from '@/lib/platform';
import { openExternalUrl } from '@/lib/external-link';
import { checkoutPath, isCheckoutPeriod, isCheckoutPlan } from '@/lib/self-serve';
import { BOOK_CALL_LABEL, needsOnboardingCall } from '@/lib/call-led';
import {
  explainMissingTeamAccess,
  getTeamAccessClient,
  type MissingTeamAccess,
  type TeamAccessClientSnapshot,
} from '@/lib/team-billing-client';
import { isPricingV2Enabled } from '@/lib/entitlements';
import { isPlanChangeForTeam } from '@/lib/plan-change';
import { HelpTip } from '@/components/shared/HelpTip';
import { TierPlanPicker, planChargeNote } from '@/components/billing/TierPlanPicker';
import { PlanCards } from '@/components/billing/PlanCards';
import { WallUrgansCard } from '@/components/billing/WallUrgansCard';
import { WallCreditsOffer } from '@/components/billing/WallCreditsOffer';
import { useCreditBalance } from '@/components/urgans-actions/useCreditBalance';
import { isCreditsPurchasable } from '@/lib/credits/config';
import { showWallCreditsOffer } from '@/lib/credits/wall-offer';
import { readPaywallPlanChoice } from '@/lib/onboarding-paywall';
import {
  wallStatTiles,
  type WallSummaryCounts,
} from '@/lib/wall-summary';
import { isWallNeed, pickWallPlan, wallPlanBadge, wallPlanReason } from '@/lib/wall-plan';
import { isOnboardingPersona } from '@/lib/onboarding';
import {
  PAID_ROLLOUT_KEY,
  isPlanWallV2Enabled,
  isWallFirstPlan,
  keepPaidRollout,
  plansAbove,
  wallOffer,
  resolveWallSituation,
} from '@/lib/plan-wall-v2';
import { PlanWallV2, PlanWallV2Skeleton } from '@/components/billing/PlanWallV2';
import { planPageGate } from '@/lib/plan-page-view';
import { AppWallpaperMark } from '@/components/app/AppWallpaper';

// The wall (NEXT_PUBLIC_FEATURE_HARD_PAYWALL). Rendered by /locked when the
// flag is on; the flag-off page is untouched beside it.
//
// TWO ACTIONS, EQUAL WEIGHT, and that is the whole design. A roster-sized deal
// closes over an invoice and a walkthrough, not a card form, so "Talk to us"
// gets the same visual weight as checkout rather than being a footnote under
// it. The founder reads a talk-to-us click as a warmer signal than a card
// attempt.
//
// COPY RULES for everything in this file: plain and confident, no guilt, no
// countdown pressure. Never the word "workspace" (founder call: it is not how
// these teams talk). No container or location metaphors. No em dashes. The
// headline states the fact and the line under it removes the fear that matters
// most, which is "have I lost my releases".
//
// Two variants:
//   owner  - the person who can actually pay: plan picker + talk to us.
//   member - everyone else: told plainly that their admin needs to act, with
//            one tap to ask them. Never shown a price, because paying is not
//            theirs to do and a picker they cannot use is just noise.

const PLAN_ORDER = ['annual', 'monthly'] as const;

const PRICING_V2 = isPricingV2Enabled();

/** Plan wall v2 (#1612): the one-button wall. Off unless set; with it off this
 *  file draws exactly what it drew before. */
const PLAN_WALL_V2 = isPlanWallV2Enabled();

/** The self-serve tiers the wall offers. A sales-led tier is absent on purpose:
 *  the full-weight "Talk to us" card beside the picker IS its path, and a radio
 *  that cannot check out would be a dead end sitting next to the real one.
 *  Exactly the reasoning that kept the legacy contactSales plan out of
 *  PLAN_ORDER above.
 *
 *  DERIVED, NOT LISTED, as of 2026-09-01 — and that is a fix rather than a
 *  tidy-up. This was a hand-written array, and it fell out of step the moment
 *  Solo became purchasable: checkout would have accepted a tier the wall never
 *  offered, so Solo would have been a price nobody could buy. It now falls out
 *  of the pricing package: a tier belongs here exactly when it is not
 *  `contactSales`, which is the same fact `isSelfServeTier` encodes on the
 *  checkout side. It also inherits the public page's order for free (cheapest
 *  first), so a visitor who compared tiers there meets the same ladder here.
 *
 *  Read from `contactSales` rather than importing `isSelfServeTier`
 *  deliberately: that lives in lib/billing-plans.ts, which is documented
 *  server-only Paystack config and has no business in a client bundle. The two
 *  definitions are held together by a test in lib/entitlements.test.ts
 *  ('the wall and checkout agree on which tiers are self-serve') rather than by
 *  a cross-boundary import.
 *
 *  Sales-led tiers drop out on their own, which is what we want: the
 *  full-weight "Talk to us" card beside this picker IS their path, and a radio
 *  that cannot check out would be a dead end sitting next to the real one. */
/** Label is a custom deal (2026-11-07): shown as a starting price beside the
 *  Talk to us links, never as a card with a checkout. */
const LABEL_FROM = formatTierFromPrice('label');

const WALL_TIERS: readonly PricingTierId[] = PRICING_TIER_ORDER.filter((tier) => !getTier(tier).contactSales);

/** Which tier a returning owner lands on. Manager since 2026-10-17, because it
 *  is the tier that carries `recommended` again (founder-approved reprice; it
 *  was Solo from 2026-09-09) — pre-selecting anything else would open the wall
 *  on a different plan than the badge points at. It must stay a member of
 *  WALL_TIERS, or the wall opens with nothing selected. */
const DEFAULT_TIER: PricingTierId = 'manager';

export function TeamWall() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isAuthLoading = useAuthStore((state) => state.isLoading);
  const logout = useAuthStore((state) => state.logout);

  const [team, setTeam] = useState<TeamAccessClientSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  // Why there is no team answer, when there is none (#1722): a free pass, a
  // failed load, or nothing to say. Null while a team answer exists.
  const [missingTeam, setMissingTeam] = useState<MissingTeamAccess | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [selectedPlan, setSelectedPlan] = useState<'annual' | 'monthly'>('annual');
  // Pricing v2 splits the one choice above into two: which tier, and how often.
  // Both are unused while the flag is off, and the legacy state above is unused
  // while it is on — kept side by side rather than overloaded, so a rollback is
  // one boolean and not a data migration in component state.
  const [selectedTier, setSelectedTier] = useState<PricingTierId>(DEFAULT_TIER);
  const [selectedInterval, setSelectedInterval] =
    useState<BillingInterval>(DEFAULT_SELLING_INTERVAL);
  // INTERVAL STATE IS BACK since 2026-09-10, when monthly went on sale again
  // alongside yearly. It was absent from 2026-09-08 while everything was billed
  // once a year, and `DEFAULT_SELLING_INTERVAL` is what it opens on. The field
  // has always been SENT on both requests — checkout and change-plan require it,
  // and it is what tells the webhook how far to set expires_at. What came back
  // is the toggle, not the field.
  // The plan picked on onboarding's paywall (URG-251 Part 3) opens selected
  // here when the trial ends. Read after mount (localStorage). effectiveTier
  // below still falls back if that tier is not purchasable here.
  // Also the starting point for the one plan the wall shows (#1258).
  const [paywallChoiceTier, setPaywallChoiceTier] = useState<PricingTierId | null>(null);
  useEffect(() => {
    const choice = readPaywallPlanChoice();
    if (!choice) return;
    setSelectedTier(choice.tier);
    setPaywallChoiceTier(choice.tier);
    // A 6-month choice saved before 2026-10-26 opens on monthly instead.
    setSelectedInterval(isSellableInterval(choice.interval) ? choice.interval : DEFAULT_SELLING_INTERVAL);
  }, []);
  const [isStartingCheckout, setIsStartingCheckout] = useState(false);
  const [busyTier, setBusyTier] = useState<PricingTierId | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  /** Set when a change completed without a redirect: a downgrade, or an upgrade
   *  too small to charge for. Both need saying out loud, because a button that
   *  goes quiet reads as a failure. */
  const [changeResult, setChangeResult] = useState<string | null>(null);
  // What is already theirs, in real numbers. Null until the lookup lands or when it
  // fails, and the wall then falls back to the generic reassurance.
  const [summaryCounts, setSummaryCounts] = useState<WallSummaryCounts | null>(null);
  // The one plan waits for the counts, so it does not swap plans in front of
  // them when the numbers land. True once the lookup has answered or failed.
  const [summarySettled, setSummarySettled] = useState(false);
  // "See all plans": the four cards as they were before #1258.
  const [showAllPlans, setShowAllPlans] = useState(false);
  const [notifyState, setNotifyState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [notifyError, setNotifyError] = useState<string | null>(null);

  // WHICH TIERS TO OFFER: the server's answer when it gave one, our own
  // derivation otherwise.
  //
  // The server knows something this bundle cannot — whether each tier's Paystack
  // Plan has actually been minted — so it filters out any tier that would fail
  // at the last step of checkout. That is what stops a customer clicking a price
  // we cannot charge, the gap this repo has shipped four times.
  //
  // ABSENT AND EMPTY MEAN DIFFERENT THINGS, and conflating them cost real
  // safety. This read `fromServer && fromServer.length > 0`, so an empty list
  // fell back to offering everything — on the reasoning that a walled team must
  // never be left with no way to pay. That reasoning holds for ABSENT (an older
  // server, a payload we could not read). It is wrong for EMPTY, which is the
  // server positively telling us it cannot charge any of them, and where the
  // fallback turns a withheld card into a radio that ends in a 500.
  //
  // It matters most in exactly the window a reprice opens: new Plan objects have
  // to be minted at the new amounts, and between the deploy and the minting the
  // honest answer is "talk to us", not a button that errors. The full-weight
  // Talk to us card is already sitting beside this one.
  const offeredTiers = useMemo(() => {
    const fromServer = team?.purchasableTiers;
    return Array.isArray(fromServer) ? fromServer : WALL_TIERS;
  }, [team?.purchasableTiers]);

  /** Is there anything here a card can actually buy? Always true on the legacy
   *  branch, which reads its own PLAN_ORDER rather than the server's answer. */
  const canCheckOut = !PRICING_V2 || offeredTiers.length > 0;

  // The tier actually in play. DERIVED rather than corrected in an effect, and
  // that is worth a sentence: the offered list arrives asynchronously, so a
  // stored selection can briefly name a tier that is not on it. Correcting that
  // with a setState-in-effect leaves one rendered frame where the checked radio
  // is absent from its own list — and, worse, a frame in which Subscribe would
  // post a tier the customer never saw. Deriving it means that state cannot
  // exist, and it costs one fewer effect.
  //
  // EVERY read of the chosen tier goes through this, never `selectedTier`: the
  // picker, both checkout bodies and the analytics. `selectedTier` stays the raw
  // record of what the user clicked.
  const effectiveTier = offeredTiers.includes(selectedTier)
    ? selectedTier
    : (offeredTiers[0] ?? selectedTier);
  // Apple forbids linking out to external payment for a digital subscription
  // from inside a reviewed iOS app. Defaults false so the pre-hydration render
  // matches the server's, then flips post-mount (the LockedPageClient pattern).
  const [isIOSNativeApp, setIsIOSNativeApp] = useState(false);
  // For the ₦1,500 assistant offer: hidden once credits are known to be waiting.
  const { balance: creditBalance, account: creditAccount } = useCreditBalance();

  // The owner may reach this page from the trial indicator while they still
  // have access, to pay early. Without this the hasAccess bounce below would
  // throw them straight back out.
  // Two deliberate arrivals, and both must survive the bounce below.
  //
  // `activate` is an owner paying early from the trial strip. `upgrade` is a
  // team that has hit a plan ceiling — UrgansUsageStrip has linked here with it
  // since the caps shipped, and NOTHING read it, so a paying Manager team
  // clicking "See plans" was bounced straight back to the app by the
  // has-access effect. That made the link a no-op round trip rather than merely
  // a dead param.
  //
  // `reactivate` is a READ-ONLY team coming to fix a failed payment, and it is
  // load-bearing for the same reason: read-only is hasAccess TRUE (that is what
  // stops it drawing the wall), so without this the bounce below would eject the
  // one team that most needs this page. Every link that sends them here carries
  // it — see READ_ONLY_REACTIVATE_HREF.
  const intent = searchParams.get('intent');
  const isDeliberateVisit =
    intent === 'activate' || intent === 'upgrade' || intent === 'reactivate';
  const isUpgradeIntent = intent === 'upgrade';
  // Which limit sent them here, when the link said (#1258).
  const needParam = searchParams.get('need');
  const need = isWallNeed(needParam) ? needParam : null;
  const isReadOnlyTeam = team?.state === 'read_only';

  const trackedRef = useRef(false);

  useEffect(() => {
    setIsIOSNativeApp(isIOSApp());
  }, []);

  const userId = user?.id ?? null;

  useEffect(() => {
    if (isAuthLoading || !userId) return;
    let cancelled = false;
    void (async () => {
      const snapshot = await getTeamAccessClient(userId, { force: true });
      const why = snapshot ? null : await explainMissingTeamAccess();
      if (!cancelled) {
        setTeam(snapshot);
        setMissingTeam(why);
        setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAuthLoading, userId, loadAttempt]);

  // A free pass has nothing to pay: send them back into the app, unless they
  // tapped a plan link on purpose, where the page tells them instead.
  useEffect(() => {
    if (missingTeam === 'free_access' && !isDeliberateVisit) router.replace(HOME_PATH);
  }, [missingTeam, isDeliberateVisit, router]);

  // The numbers behind "your things are safe": rollouts, activities and teammates.
  // Telemetry-grade: a failure only means the generic line shows instead.
  useEffect(() => {
    // A team moving up has access and still needs the counts to pick its plan.
    if (!team || (team.hasAccess && !isDeliberateVisit)) return;
    let cancelled = false;
    void (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) return;
        const response = await fetch('/api/billing/wall-summary', {
          headers: { Authorization: `Bearer ${token}`, 'x-urganize-prefetch': '1' },
        });
        if (!response.ok) return;
        const counts = (await response.json()) as WallSummaryCounts;
        if (!cancelled) {
          setSummaryCounts(counts);
        }
      } catch {
        // The generic line already says it.
      } finally {
        if (!cancelled) setSummarySettled(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [team, isDeliberateVisit]);

  // Access came back while they were sitting here (the webhook landed, or an
  // admin comped them). Send them back into the app.
  useEffect(() => {
    if (!isDeliberateVisit && team?.hasAccess) {
      router.replace(HOME_PATH);
    }
  }, [isDeliberateVisit, team?.hasAccess, router]);

  // Tell the server a human is looking at the wall. It decides whether this is
  // the first hit or a return visit and whether the founder hears about it, so
  // the client cannot forge either. Once per mount, and never for an owner who
  // came here voluntarily to pay early.
  useEffect(() => {
    if (trackedRef.current) return;
    if (isLoading || !team || team.hasAccess) return;
    trackedRef.current = true;
    void (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) return;
        await fetch('/api/billing/track', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            event: 'paywall_view',
            planViewed: PRICING_V2 ? effectiveTier : selectedPlan,
          }),
        });
      } catch {
        // Telemetry must never affect what the user sees.
      }
    })();
  }, [isLoading, team, selectedPlan, effectiveTier]);

  const handleActivate = useCallback(async (tierArg?: PricingTierId, intervalArg?: BillingInterval | null) => {
    // Plan wall v2 passes the period: a move up keeps the one already paid for.
    // Null means it could not read that period, so the plan change leaves it
    // to the server (which keeps the current one) and a checkout uses the switch.
    const keepPeriod = intervalArg === null;
    const interval = intervalArg ?? selectedInterval;
    // The plan card's own button passes its plan (X-style wall, 2026-10-26);
    // the older single button uses the selection.
    const tier = tierArg ?? effectiveTier;
    // The paid screen (#1683) opens the rollout the wall named. Kept in this tab
    // only; the payment page falls back to Home when it is missing.
    if (PLAN_WALL_V2 && typeof window !== 'undefined') {
      try {
        const named = summaryCounts?.v2?.nextRelease;
        if (named?.id) window.sessionStorage.setItem(PAID_ROLLOUT_KEY, keepPaidRollout({ id: named.id, title: named.title }));
        else window.sessionStorage.removeItem(PAID_ROLLOUT_KEY);
      } catch {
        // Private mode or storage off: the paid screen opens Home instead.
      }
    }
    setBusyTier(tier);
    setCheckoutError(null);
    setChangeResult(null);
    setIsStartingCheckout(true);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error('Sign in again and retry.');

      // A TEAM THAT ALREADY HAS ACCESS IS CHANGING PLAN, NOT ACTIVATING ONE,
      // and sending them to start-checkout would be actively harmful: that
      // route initializes with a Paystack plan code, so Paystack opens a SECOND
      // subscription on the same customer, and `subscription.create` matches on
      // paystack_customer_code — overwriting the code on our single row and
      // orphaning a subscription that keeps billing. It would also recompute
      // expires_at from scratch and throw away the period they already paid for.
      // canWrite, NOT hasAccess. A read-only team has access and no live period,
      // so quotePlanChange would refuse it with 'no_active_period' — a dead end
      // on the only button that page offers them. They are REACTIVATING, which
      // is an ordinary checkout. Reading canWrite here means this branch and the
      // quote agree by construction rather than by coincidence.
      //
      // ONLY A TEAM THAT REALLY PAYS (#1161). Since the Free plan (2026-11-08) a
      // team on Free, a trial or credits has access and can write with no paid
      // plan at all, so this branch refused every one of them with "There is no
      // active plan to change yet" and they could not pay. isPlanChangeForTeam
      // is the one rule; and if the server still finds no paid period, the tap
      // carries on to checkout below instead of stopping on that message.
      if (PRICING_V2 && isPlanChangeForTeam(team)) {
        const changeResponse = await fetch('/api/billing/change-plan', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(keepPeriod ? { plan: tier } : { plan: tier, interval }),
        });
        const changePayload = (await changeResponse.json().catch(() => ({}))) as {
          kind?: string;
          authorizationUrl?: string;
          effectiveAt?: string;
          error?: string;
          reason?: string;
        };
        const nothingToChange = !changeResponse.ok && changePayload.reason === 'no_active_period';
        if (!changeResponse.ok && !nothingToChange) {
          throw new Error(changePayload.error || 'Could not change your plan.');
        }
        if (!nothingToChange) {
        // An upgrade with something to pay goes to Paystack; a downgrade and a
        // free upgrade are already done, so say so rather than redirecting
        // somewhere that would look like a failed payment.
        if (changePayload.authorizationUrl) {
          if (isNativePlatform()) {
            await openExternalUrl(changePayload.authorizationUrl);
            setIsStartingCheckout(false);
          } else if (typeof window !== 'undefined') {
            window.location.href = changePayload.authorizationUrl;
          }
          return;
        }
        setChangeResult(
          changePayload.kind === 'downgrade'
            ? 'Done. Your new plan starts when this period ends, and nothing changes before then.'
            : 'Done. Your new plan is active now.'
        );
        setIsStartingCheckout(false);
        if (userId) void getTeamAccessClient(userId, { force: true }).then(setTeam);
        return;
        }
      }

      // Self-serve checkout (2026-10-22): the owner's own new purchase goes to
      // the one checkout page, which offers card AND bank transfer and shows
      // what they get. An admin paying for somebody else's team keeps the old
      // path, which credits the owner through workspaceId.
      if (
        PRICING_V2 &&
        userId &&
        team?.ownerUserId === userId &&
        isCheckoutPlan(tier) &&
        isCheckoutPeriod(interval)
      ) {
        router.push(checkoutPath({ plan: tier, period: interval }));
        return;
      }

      const response = await fetch('/api/billing/start-checkout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        // Under v2 the tier and the interval are two fields, and the interval
        // is REQUIRED: resolveCheckoutPurchase rejects a tier without one,
        // because nothing else could tell the webhook how far to set
        // expires_at. Flag off, this body is byte-identical to before.
        body: JSON.stringify({
          plan: PRICING_V2 ? tier : selectedPlan,
          currency: 'NGN',
          ...(PRICING_V2 ? { interval } : {}),
          ...(team?.primaryWorkspaceId ? { workspaceId: team.primaryWorkspaceId } : {}),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        authorizationUrl?: string;
        error?: string;
      };
      if (!response.ok || !payload.authorizationUrl) {
        throw new Error(payload.error || 'Could not start checkout.');
      }

      // Android: a Paystack page should not take over the app's own webview.
      if (isNativePlatform()) {
        await openExternalUrl(payload.authorizationUrl);
        setIsStartingCheckout(false);
      } else if (typeof window !== 'undefined') {
        window.location.href = payload.authorizationUrl;
      }
    } catch (error) {
      setCheckoutError(errorMessage(error, 'Could not start checkout.'));
      setIsStartingCheckout(false);
    }
  }, [
    selectedPlan,
    effectiveTier,
    team,
    selectedInterval,
    router,
    userId,
    summaryCounts,
  ]);

  const trackTalkToUs = useCallback(async () => {
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return;
      await fetch('/api/billing/track', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'talk_to_us',
          planViewed: PRICING_V2 ? effectiveTier : selectedPlan,
        }),
      });
    } catch {
      // Never block the conversation on telemetry.
    }
  }, [selectedPlan, effectiveTier]);

  const handleWhatsApp = useCallback(() => {
    void trackTalkToUs();
    void openExternalUrl(SALES_WHATSAPP_URL);
  }, [trackTalkToUs]);

  const handleEmail = useCallback(() => {
    void trackTalkToUs();
    if (typeof window !== 'undefined') {
      window.location.href = `mailto:${SALES_CONTACT_EMAIL}?subject=${encodeURIComponent(
        'Urganize plan for my team'
      )}`;
    }
  }, [trackTalkToUs]);

  const handleNotifyAdmin = useCallback(async () => {
    setNotifyError(null);
    setNotifyState('sending');
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error('Sign in again and retry.');
      const response = await fetch('/api/billing/notify-admin', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(payload.error || 'Could not send that.');
      setNotifyState('sent');
    } catch (error) {
      setNotifyError(errorMessage(error, 'Could not send that.'));
      setNotifyState('error');
    }
  }, []);

  const ownerLabel = useMemo(() => team?.ownerName?.trim() || null, [team?.ownerName]);

  const gate = planPageGate({
    isAuthLoading,
    userId: isAuthenticated ? userId : null,
    isPlanLoading: isLoading,
  });

  if (gate === 'loading') {
    return (
      <main className="min-h-screen px-4 py-12">
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-8">
          <Logo />
          <div className="h-8 w-64 animate-pulse rounded bg-bg-elevated" />
          <div className="h-48 w-full animate-pulse rounded-lg bg-bg-elevated" />
        </div>
      </main>
    );
  }

  if (gate === 'sign_in') {
    return (
      <main className="min-h-screen px-4 py-12">
        <div className="mx-auto flex w-full max-w-md flex-col gap-6">
          <Logo />
          <h1 className="font-display text-2xl font-semibold text-content-primary">
            Sign in to continue.
          </h1>
          <Button variant="primary" onClick={() => router.push('/login?next=/locked')}>
            Sign in
          </Button>
        </div>
      </main>
    );
  }

  // A free pass (#1722): full access and nothing to pay, so no admin message.
  if (missingTeam === 'free_access') {
    return (
      <main className="min-h-screen px-4 py-12">
        <div className="mx-auto flex w-full max-w-md flex-col gap-6">
          <Logo />
          <header className="flex flex-col gap-3">
            <h1 className="font-display text-title-phone font-semibold text-content-primary">
              You have free access.
            </h1>
            <p className="text-body leading-7 text-content-secondary">
              There is nothing to pay. Everything in Urganize is open to you.
            </p>
          </header>
          <Button variant="primary" onClick={() => router.replace(HOME_PATH)}>
            Go to Home
          </Button>
        </div>
      </main>
    );
  }

  // The plan could not be read (#1722): say so, rather than guess at a role.
  if (missingTeam === 'failed') {
    return (
      <main className="min-h-screen px-4 py-12">
        <div className="mx-auto flex w-full max-w-md flex-col gap-6">
          <Logo />
          <header className="flex flex-col gap-3">
            <h1 className="font-display text-title-phone font-semibold text-content-primary">
              Your plan didn’t load.
            </h1>
            <p className="text-body leading-7 text-content-secondary">
              Check your connection and try again.
            </p>
          </header>
          <Button
            variant="primary"
            onClick={() => {
              setIsLoading(true);
              setLoadAttempt((count) => count + 1);
            }}
          >
            Try again
          </Button>
        </div>
      </main>
    );
  }

  // Inside the iPhone app Apple's rules (3.1.1, 3.1.3) bar any pointer to a
  // payment: no price, no plan picker, no "talk to us", no link to the website
  // to subscribe. So this is the whole screen there: say where things stand,
  // let them check again (a plan fixed elsewhere unlocks on the next check),
  // and let them sign out. Everything below is the web, Android and browser
  // wall, unchanged.
  if (isIOSNativeApp) {
    return (
      <main className="min-h-screen px-4 py-12">
        <div className="mx-auto flex w-full max-w-md flex-col gap-6">
          <Logo />
          <header className="flex flex-col gap-3">
            <h1 className="font-display text-2xl font-semibold text-content-primary">
              {isReadOnlyTeam ? 'Your plan has ended.' : 'Your trial has ended.'}
            </h1>
            <p className="text-base leading-7 text-content-secondary">
              {isReadOnlyTeam
                ? 'Your team can still see everything it made.'
                : 'Your drops, tasks and files are safe and waiting.'}
            </p>
          </header>
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => {
              if (userId) void getTeamAccessClient(userId, { force: true }).then(setTeam);
            }}
          >
            Check again
          </Button>
          <p className="text-center text-xs text-content-tertiary">
            {user?.email ? (
              <>
                Signed in as <span className="text-content-secondary">{user.email}</span>. Not you?{' '}
                <button
                  type="button"
                  onClick={() => {
                    void logout().then(() => router.push('/login'));
                  }}
                  className="underline text-content-secondary hover:text-content-primary"
                >
                  Sign out
                </button>
                .
              </>
            ) : null}
          </p>
        </div>
      </main>
    );
  }

  const isOwner = Boolean(team?.isOwnerOrAdmin);
  // The X-style plan cards (2026-10-26) whenever an owner can pay by card here.
  // iOS, the legacy picker and "nothing to buy" keep the single card below.
  const showCards = isOwner && PRICING_V2 && canCheckOut && !isIOSNativeApp;
  // Dollars outside Nigeria (#1120): the server says which, from where the
  // payer is and whether Bachs can charge them. Naira when it does not say.
  const currency = team?.currency === 'USD' ? 'USD' : 'NGN';
  const showCreditsOffer = showWallCreditsOffer({
    purchasable: isCreditsPurchasable(),
    isIOSApp: isIOSNativeApp,
    isOwnerOrAdmin: isOwner,
    isUpgradeIntent,
    teamState: team?.state ?? null,
    balance: creditBalance,
  });
  // No starting price in dollars.
  const introMonthsLeft = currency === 'USD' ? 0 : (team?.introMonthsLeft ?? 0);
  // A team that has never paid (2026-10-31, no trial): this is its first
  // screen after "Your team", so it reads as a start, not as a lapse.
  const isFirstPlan =
    !isUpgradeIntent && !isReadOnlyTeam && team?.state === 'walled' && introMonthsLeft >= INTRO_MONTHS;
  // Plan wall v2 only: never paid, read before the dollar rule above zeroes the
  // starting-price months, so a new team paying in dollars is a first plan too.
  // The old wall keeps its own reading.
  const isFirstPlanV2 = isWallFirstPlan({
    isUpgradeIntent,
    isReadOnly: isReadOnlyTeam,
    state: team?.state,
    serverIntroMonthsLeft: team?.introMonthsLeft,
  });
  const anyIntroPrice = offeredTiers.some((tier) => getIntroPrice(tier) !== null);
  // THE ONE PLAN (#1258): the plan that fits what the team already has, so
  // paying is one decision rather than a comparison. Null shows every plan.
  const wallUsage = summaryCounts
    ? {
        artists: summaryCounts.artists ?? null,
        seats: summaryCounts.seats ?? null,
        activeReleases: summaryCounts.activeReleases ?? null,
      }
    : null;
  const wallPlanInput = {
    offered: offeredTiers,
    isUpgrade: isUpgradeIntent,
    currentTier: isUpgradeIntent ? (team?.tier ?? null) : null,
    need,
    persona: isOnboardingPersona(summaryCounts?.persona) ? summaryCounts.persona : null,
    chosenTier: paywallChoiceTier,
    usage: wallUsage,
  };
  const wallPlan = summarySettled ? pickWallPlan(wallPlanInput) : null;
  const showOnePlan = Boolean(wallPlan) && !showAllPlans;
  const cardTiers = showOnePlan && wallPlan ? [wallPlan.tier] : offeredTiers;
  const payLabel = (tier: PricingTierId): string => {
    const price = getTierPriceIn(tier, selectedInterval, currency, team?.priceList);
    return price ? `Pay ${formatMoney(price.amount, currency)} and start` : `Get ${getTier(tier).label}`;
  };

  // Plan wall v2 (#1612) takes the place of the heading and the plan cards for
  // an owner who can pay here. Everything else on this page is unchanged.
  const showWallV2 = PLAN_WALL_V2 && showCards;
  // Label joins the list for a team no plan on sale can hold (#1688).
  const wallV2 = wallOffer({
    offered: offeredTiers,
    recommended: wallPlan?.tier ?? null,
    isUpgrade: isUpgradeIntent,
    currentTier: wallPlanInput.currentTier,
    need,
    usage: wallUsage,
  });
  const wallV2Above = isUpgradeIntent ? plansAbove(team?.tier, wallV2.offered) : [];

  return (
    <main className="min-h-screen px-4 py-12">
      {PLAN_WALL_V2 ? <AppWallpaperMark /> : null}
      <div className={`mx-auto flex w-full flex-col ${showWallV2 ? 'max-w-[640px] gap-6' : `gap-8 ${showCards && !showOnePlan ? 'max-w-3xl' : 'max-w-xl'}`}`}>
        <div className={showWallV2 ? 'flex justify-center' : undefined}><Logo /></div>

        {showWallV2 ? null : (
        <header className={`flex flex-col gap-3 ${showCards ? 'items-center text-center' : ''}`}>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-content-tertiary">
            {isUpgradeIntent
              ? 'Your plan'
              : isReadOnlyTeam
                ? 'Your plan ended'
                : isFirstPlan
                  ? 'Pick a plan to start'
                  : team?.state === 'walled'
                    ? 'Your trial has ended'
                    : 'Your plan'}
          </p>
          <div className={`flex items-center gap-2 ${showCards ? 'justify-center' : ''}`}>
            <h1 className="font-display text-3xl leading-tight text-balance text-content-primary sm:text-4xl">
              {isUpgradeIntent
                ? 'Move up a plan.'
                : isReadOnlyTeam
                  ? 'Start making changes again.'
                  : isFirstPlan
                    ? 'Run your music like a pro.'
                    : 'Pick up where you left off.'}
            </h1>
            <HelpTip
              helpKey={isUpgradeIntent ? 'wall.upgrade' : isReadOnlyTeam ? 'wall.readonly' : 'wall.kept'}
              className="shrink-0"
            />
          </div>
          {!isUpgradeIntent && !isReadOnlyTeam && summaryCounts && wallStatTiles(summaryCounts).length > 0 ? (
            // Their own work, in real numbers, is the strongest reason to carry
            // on: people protect what they have already built. Facts only.
            <ul className="mt-2 grid grid-cols-3 gap-3" aria-label="What is waiting for your team">
              {wallStatTiles(summaryCounts).map((tile) => (
                <li
                  key={tile.label}
                  className="rounded-2xl border border-stroke-default bg-bg-surface px-3 py-3 text-center"
                >
                  <span className="block font-display text-2xl text-content-primary tabular-nums">
                    {tile.value}
                  </span>
                  <span className="block text-xs text-content-tertiary">{tile.label}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </header>
        )}

        {isOwner ? (
          <div className="flex flex-col gap-4">
            {/* Activate. Annual first and highlighted: it is the better deal
                and the one most teams should take. */}
            {showWallV2 ? (
              !summarySettled ? (
                <PlanWallV2Skeleton
                  rows={wallV2Above.length > 0 ? 1 + wallV2Above.length : offeredTiers.length}
                  period={!(wallV2Above.length > 0 && isPlanChangeForTeam(team))}
                />
              ) : (
                <PlanWallV2
                  situation={resolveWallSituation({ isUpgradeIntent, isReadOnly: isReadOnlyTeam, isFirstPlan: isFirstPlanV2 })}
                  offered={wallV2.offered}
                  recommended={wallV2.recommended}
                  currentTier={isUpgradeIntent ? (team?.tier ?? null) : null}
                  isPlanChange={isPlanChangeForTeam(team)}
                  persona={wallPlanInput.persona}
                  need={need}
                  usage={wallUsage}
                  facts={summaryCounts?.v2 ?? null}
                  currency={currency}
                  introMonthsLeft={introMonthsLeft}
                  priceList={team?.priceList}
                  interval={selectedInterval}
                  onInterval={setSelectedInterval}
                  initialTier={paywallChoiceTier}
                  onPay={(tier, interval) => {
                    setSelectedTier(tier);
                    void handleActivate(tier, interval);
                  }}
                  busy={isStartingCheckout}
                  error={checkoutError}
                  done={changeResult}
                  onWhatsApp={handleWhatsApp}
                />
              )
            ) : showCards ? (
              <div className="flex flex-col gap-5">
                {!summarySettled ? (
                  // The counts decide the plan; hold its place for a moment.
                  <div aria-hidden="true" className="mx-auto h-[560px] w-full max-w-md animate-pulse rounded-3xl bg-bg-elevated" />
                ) : (
                <div className={showOnePlan ? 'mx-auto w-full max-w-md' : ''}>
                <PlanCards
                  tiers={cardTiers}
                  featured={
                    showOnePlan && wallPlan
                      ? { badge: wallPlanBadge(wallPlan.kind), reason: wallPlanReason(wallPlan, wallPlanInput) }
                      : null
                  }
                  selectedInterval={selectedInterval}
                  onSelectInterval={setSelectedInterval}
                  introMonthsLeft={introMonthsLeft}
                  priceList={team?.priceList}
                  currency={currency}
                  currentTier={isUpgradeIntent ? (team?.tier ?? null) : null}
                  onChoose={(tier) => {
                    setSelectedTier(tier);
                    void handleActivate(tier);
                  }}
                  busyTier={isStartingCheckout ? busyTier : null}
                  disabled={isStartingCheckout}
                  buttonLabel={(tier) =>
                    needsOnboardingCall(tier, selectedInterval)
                      ? BOOK_CALL_LABEL
                      : isUpgradeIntent
                        ? `Move to ${getTier(tier).label}`
                        : isFirstPlan
                          ? payLabel(tier)
                          : `Get ${getTier(tier).label}`
                  }
                />
                </div>
                )}

                {summarySettled && wallPlan ? (
                  <p className="text-center text-sm text-content-secondary">
                    {showAllPlans ? null : 'Need something different? '}
                    <button
                      type="button"
                      onClick={() => setShowAllPlans((value) => !value)}
                      className="motion-focus font-semibold text-content-primary underline underline-offset-4 hover:text-brand"
                    >
                      {showAllPlans ? 'Back to the plan for you' : 'See all plans'}
                    </button>
                  </p>
                ) : null}

                {checkoutError ? (
                  <p role="alert" className="flex items-start justify-center gap-2 text-sm text-status-error">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    <span>{checkoutError}</span>
                  </p>
                ) : null}

                {changeResult ? (
                  <p className="flex items-start justify-center gap-2 text-sm text-content-secondary">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand" />
                    <span>{changeResult}</span>
                  </p>
                ) : null}

                {/* Label is contact-us: a quiet line, not a third card. */}
                <p className="text-center text-sm text-content-secondary">
                  Running a label?{' '}
                  <button
                    type="button"
                    onClick={handleWhatsApp}
                    className="motion-focus font-semibold text-content-primary underline underline-offset-4 hover:text-brand"
                  >
                    Talk to us on WhatsApp
                  </button>
                </p>
                <p className="text-center text-xs leading-5 text-content-tertiary">
                  Prices in Naira, for your whole team.
                  {anyIntroPrice && introMonthsLeft > 0 ? ' The first month offer is for teams paying for the first time.' : ''}{' '}
                  Card or bank transfer. Cancel any time.
                </p>
                {isFirstPlan ? <FounderOffer proof /> : null}
              </div>
            ) : (
              <Card padding="lg" className="flex flex-col gap-5">
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-lg font-semibold text-content-primary">
                    Pick your plan
                  </h2>
                  <HelpTip helpKey="wall.plan" />
                </div>

                <>
                    {PRICING_V2 && !canCheckOut ? (
                      // Nothing is mintable in this environment. Say so plainly
                      // rather than rendering an empty fieldset above a button
                      // that would 500 — and point at the card beside this one,
                      // because a refusal with no next step is a dead end.
                      <p className="rounded-lg border border-stroke-default bg-bg-elevated p-4 text-sm text-content-secondary">
                        Card payment is not available right now. Talk to us and we
                        will get your team on a plan today.
                      </p>
                    ) : PRICING_V2 ? (
                      <TierPlanPicker
                        tiers={offeredTiers}
                        selectedTier={effectiveTier}
                        onSelectTier={setSelectedTier}
                        selectedInterval={selectedInterval}
                        onSelectInterval={setSelectedInterval}
                        introMonthsLeft={introMonthsLeft}
                  priceList={team?.priceList}
                        currency={currency}
                        disabled={isStartingCheckout}
                      />
                    ) : (
                    /* THE LEGACY PICKER, and the one place a monthly figure
                       survives the 2026-09-08 annual-only reprice. Deliberate:
                       this branch only renders with NEXT_PUBLIC_FEATURE_PRICING_V2
                       OFF, which is the documented rollback state, and its numbers
                       come from BILLING_PLANS — what real legacy subscribers still
                       renew against. Sweeping it would mean editing their prices
                       to tidy a screen nobody in production sees. */
                    <div role="radiogroup" aria-label="Choose a plan" className="flex flex-col gap-2">
                      {PLAN_ORDER.map((planId) => {
                        const plan = getPlan(planId);
                        const isActive = selectedPlan === planId;
                        return (
                          <button
                            key={planId}
                            type="button"
                            role="radio"
                            aria-checked={isActive}
                            onClick={() => setSelectedPlan(planId)}
                            className={`flex items-start justify-between gap-3 rounded-lg border p-4 text-left transition-colors ${
                              isActive
                                ? 'border-brand bg-brand/5'
                                : 'border-stroke-default bg-bg-elevated hover:border-stroke-strong'
                            }`}
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm font-semibold text-content-primary">
                                {plan.label}
                                {planId === 'annual' ? (
                                  <span className="ml-2 rounded-full bg-brand/12 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-brand">
                                    2 months free
                                  </span>
                                ) : null}
                              </span>
                              <span className="mt-1 block text-xs text-content-tertiary">
                                {plan.description}
                              </span>
                            </span>
                            <span className="shrink-0 text-sm font-semibold text-content-primary">
                              {formatPlanCyclePrice(planId, 'NGN')}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    )}


                    {/* HIDDEN rather than disabled when there is nothing to buy.
                        A greyed-out button with no explanation is the pattern this
                        repo already corrected on the seat cap: there the round
                        trip carried the reason, and here the server has already
                        given it, so the line above says it and the button goes. */}
                    {canCheckOut ? (
                      <Button
                        variant="primary"
                        className="min-h-14 w-full text-base"
                        disabled={isStartingCheckout}
                        onClick={() => void handleActivate()}
                      >
                        {isStartingCheckout
                          ? 'Opening secure checkout'
                          : PRICING_V2 && needsOnboardingCall(effectiveTier, selectedInterval)
                            ? BOOK_CALL_LABEL
                            : isUpgradeIntent
                            ? 'Change your plan'
                            : isReadOnlyTeam
                              ? 'Start your plan again'
                              : 'Activate and keep going'}
                      </Button>
                    ) : null}

                    {canCheckOut && PRICING_V2 && !needsOnboardingCall(effectiveTier, selectedInterval) ? (
                      <p className="text-center text-xs text-content-tertiary">
                        {planChargeNote(effectiveTier, selectedInterval, introMonthsLeft, currency, team?.priceList)}
                      </p>
                    ) : null}

                    {checkoutError ? (
                      <p role="alert" className="flex items-start gap-2 text-sm text-status-error">
                        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                        <span>{checkoutError}</span>
                      </p>
                    ) : null}

                    {changeResult ? (
                      <p className="flex items-start gap-2 text-sm text-content-secondary">
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand" />
                        <span>{changeResult}</span>
                      </p>
                    ) : null}
                </>
              </Card>
            )}

            {/* The ₦1,500 assistant offer (#1243): a second choice right under the
                plans, for a team with no plan. Rules in lib/credits/wall-offer.ts. */}
            {showCreditsOffer ? <WallCreditsOffer account={creditAccount} currency={currency} /> : null}

            {/* Talk to us: a quiet second path, not a rival button. One filled action
                converts best; teams that close over an invoice still find this in one
                tap, right under the thing they are deciding about. */}
            {LABEL_FROM && !showWallV2 ? (
              <p className="text-center text-sm text-content-secondary">
                Running a label? Label is priced with you and set up with you.
              </p>
            ) : null}
            <div className={showWallV2 ? 'hidden' : 'flex flex-wrap items-center justify-center gap-x-4 text-sm'}>
              <button
                type="button"
                onClick={handleWhatsApp}
                className="motion-focus inline-flex min-h-11 items-center gap-1 font-semibold text-content-primary underline underline-offset-4 hover:text-brand"
              >
                <MessageCircle className="size-4" aria-hidden="true" />
                WhatsApp us
              </button>
              <button
                type="button"
                onClick={handleEmail}
                className="motion-focus inline-flex min-h-11 items-center font-semibold text-content-primary underline underline-offset-4 hover:text-brand"
              >
                Email us
              </button>
              <HelpTip helpKey="wall.talk" />
            </div>
          </div>
        ) : (
          <Card padding="lg" className="flex max-w-2xl flex-col gap-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-content-primary">
                Your team admin needs to activate the plan.
              </h2>
              <p className="mt-2 text-sm leading-6 text-content-secondary">
                {ownerLabel
                  ? `${ownerLabel} runs billing for this team. Once the plan is active, everything you were working on is right here.`
                  : 'The person who runs billing for this team can activate it. Once the plan is active, everything you were working on is right here.'}
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Button
                variant="primary"
                disabled={notifyState === 'sending' || notifyState === 'sent'}
                onClick={handleNotifyAdmin}
              >
                {notifyState === 'sending'
                  ? 'Sending'
                  : notifyState === 'sent'
                    ? 'Your admin has been notified'
                    : 'Notify my admin'}
              </Button>
              {notifyState === 'sent' ? (
                <span className="text-sm text-content-tertiary">
                  We let them know you are waiting.
                </span>
              ) : null}
            </div>

            {notifyError ? (
              <p role="alert" className="flex items-start gap-2 text-sm text-status-error">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <span>{notifyError}</span>
              </p>
            ) : null}
          </Card>
        )}

        {/* UrgAns stays usable on credits, changes included, while the rest of the
            app is behind the wall. Renders nothing with credits off or no balance. */}
        <WallUrgansCard hideBuyRow={showCreditsOffer} />

        {/* Bigger and darker than a footer line usually is: on the wall it sits on
            the busy part of the picture (#1694). */}
        <p className="text-center text-[13px] leading-snug text-content-primary">
          {user?.email ? (
            <>
              Signed in as {user.email}.{' '}
              {/* This page has no app chrome, so without this a person on the
                  wrong account had no way off it. */}
              <button
                type="button"
                onClick={() => {
                  void logout().then(() => router.push('/login'));
                }}
                className="underline underline-offset-4 hover:text-brand"
              >
                Not you? Sign out
              </button>
              .
            </>
          ) : null}
        </p>
      </div>
    </main>
  );
}
