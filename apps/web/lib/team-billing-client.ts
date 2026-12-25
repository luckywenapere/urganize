// Team access, client side. One fetch shared by every surface that needs it.
//
// Three things ask this question on the same navigation — the in-session gate
// (HardPaywallGate), the trial indicator (TeamTrialStrip) and the wall itself
// (TeamWall) — so without a shared read they would each hit
// /api/subscription-status separately on every page change. The module-level
// cache collapses those into one request per user per short window.
//
// Deliberately NOT a Zustand store: this is a cache of a server answer, not
// app state anyone mutates, and the consumers live in different trees
// (AppShell bridges, chrome, a standalone page). A plain module keyed by user
// id is the smaller thing that works — the CardTrialGate precedent.

import { supabase } from './supabase/client';
import { PREVIOUS_PRICE_LIST_VERSION, PRICE_LIST_VERSION, isPricingTierId } from '@urganize/pricing';
import type { PriceListVersion, PricingTierId } from '@urganize/pricing';
import type { TeamAccessReason, TeamAccessState } from './team-billing';

export type TeamAccessClientSnapshot = {
  hasAccess: boolean;
  /** False only for a read-only team (paid before, lapsed since). Read this
   *  rather than comparing `state`: hasAccess and canWrite are the COMBINED
   *  answers across every team the person belongs to, while `state` describes
   *  the primary team alone. */
  canWrite: boolean;
  state: TeamAccessState;
  reason: TeamAccessReason;
  primaryWorkspaceId: string | null;
  teamName: string | null;
  trialEndsAt: string | null;
  trialDaysLeft: number;
  inGrace: boolean;
  isOwnerOrAdmin: boolean;
  ownerUserId: string | null;
  ownerName: string | null;
  /** The primary workspace's resolved plan tier, when the server sent one.
   *  Client-side use is a courtesy lock glyph only (e.g. dimming a button
   *  before a round trip) — the actual gate is enforced server-side on every
   *  write, keyed off the OBJECT's owning team's tier, not this one. Absent
   *  means an older server or a resolution failure; treat as "don't know",
   *  never as "ungated". */
  tier?: PricingTierId;
  /** Which tiers this deployment can actually charge, in pricing-page order.
   *
   *  A SERVER FACT, and that is the point: whether a tier's Paystack Plan has
   *  been minted lives in an env var the browser cannot read, so a client-side
   *  derivation would inevitably offer a tier that 500s at the last step. The
   *  wall renders exactly this list. Empty or absent means "we could not tell",
   *  and the wall falls back to its own derivation rather than showing nothing —
   *  a wall with no way to pay is worse than one offering a tier that might
   *  fail. See purchasableTiers() in lib/billing-plans.ts. */
  purchasableTiers?: PricingTierId[];
  /** Starting-price months the paying owner has left (2026-10-26). Absent from
   *  an older server: treat as none, so the wall never shows a price lower than
   *  checkout would charge. */
  introMonthsLeft?: number;
  /** The price list the owner buys from (#1837). Absent means today's list. */
  priceList?: PriceListVersion;
  /** Payments go through Bachs (2026-11-01): any currency, mobile money,
   *  crypto. A server fact (the key lives in an env var). */
  payWithBachs?: boolean;
  /** Dollars outside Nigeria (#1120), Naira otherwise. */
  currency?: 'NGN' | 'USD';
};

/** How long a fetched answer is reused. Short in both directions: the wall must
 * appear promptly when a trial lapses and disappear promptly once a team pays.
 * The server's own 30s positive-only cache is the real rate limit. */
const CACHE_TTL_MS = 20 * 1000;

type CacheEntry = {
  userId: string;
  snapshot: TeamAccessClientSnapshot | null;
  fetchedAt: number;
};

let cache: CacheEntry | null = null;
let inFlight: { userId: string; promise: Promise<TeamAccessClientSnapshot | null> } | null = null;

/** Drop the cached answer. Called after a mutation that should change it (a
 * completed checkout returning to the app). */
export function invalidateTeamAccessClientCache(): void {
  cache = null;
  inFlight = null;
}

// The endpoint identifies the user from the bearer token, so this takes no
// user id; the caller keys the CACHE by user id, which is what matters.
async function fetchTeamAccess(): Promise<TeamAccessClientSnapshot | null> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return null;

    const response = await fetch('/api/subscription-status', {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (!response.ok) return null;

    const payload = (await response.json().catch(() => ({}))) as {
      teamAccess?: Partial<TeamAccessClientSnapshot> | null;
      purchasableTiers?: unknown;
      introMonthsLeft?: unknown;
      priceList?: unknown;
      payWithBachs?: unknown;
      currency?: unknown;
    };
    const team = payload.teamAccess;

    // A sibling of teamAccess rather than a member of it: it is a fact about
    // this deployment's Paystack configuration, not about this user's team.
    // Validated element-by-element because it crosses the wire — an unknown id
    // reaching the wall would render a radio for a tier that does not exist.
    const purchasable = Array.isArray(payload.purchasableTiers)
      ? payload.purchasableTiers.filter((tier): tier is PricingTierId => isPricingTierId(tier))
      : [];
    // No teamAccess object means the flag is off server-side. Null, not a
    // fabricated "walled" — the caller must not act on an absent answer.
    if (!team || typeof team.hasAccess !== 'boolean') return null;

    return {
      hasAccess: team.hasAccess,
      // Absent means an older server that predates read-only mode; treat it as
      // writable, matching every fail-open decision in this feature.
      canWrite: team.canWrite !== false,
      state: (team.state as TeamAccessState) ?? 'trial',
      reason: (team.reason as TeamAccessReason) ?? 'no_trial_stamp',
      primaryWorkspaceId: team.primaryWorkspaceId ?? null,
      teamName: team.teamName ?? null,
      trialEndsAt: team.trialEndsAt ?? null,
      trialDaysLeft: Number(team.trialDaysLeft) || 0,
      inGrace: Boolean(team.inGrace),
      isOwnerOrAdmin: Boolean(team.isOwnerOrAdmin),
      ownerUserId: team.ownerUserId ?? null,
      ownerName: team.ownerName ?? null,
      // Validated the same way as purchasableTiers: an unrecognised string
      // crossing the wire must not be trusted as a real tier id.
      ...(isPricingTierId(team.tier) ? { tier: team.tier } : {}),
      // Omitted rather than sent as [] when we learned nothing, so the wall can
      // tell "no tier is chargeable" from "an older server did not say".
      ...(purchasable.length > 0 ? { purchasableTiers: purchasable } : {}),
      introMonthsLeft: Math.max(0, Math.floor(Number(payload.introMonthsLeft) || 0)),
      priceList: payload.priceList === PREVIOUS_PRICE_LIST_VERSION ? PREVIOUS_PRICE_LIST_VERSION : PRICE_LIST_VERSION,
      payWithBachs: payload.payWithBachs === true,
      currency: payload.currency === 'USD' ? 'USD' : 'NGN',
    };
  } catch {
    // Fail open: null means "we do not know", and every consumer treats that
    // as "do nothing".
    return null;
  }
}

/**
 * The team's access answer, cached per user for CACHE_TTL_MS. Concurrent
 * callers on the same navigation share one request.
 *
 * Returns null when we could not tell (flag off server-side, no session, a
 * failed or unparseable response). Consumers must treat null as "no opinion"
 * and never as "walled".
 */
export async function getTeamAccessClient(
  userId: string,
  options: { force?: boolean } = {}
): Promise<TeamAccessClientSnapshot | null> {
  if (!userId) return null;

  if (!options.force && cache && cache.userId === userId) {
    if (Date.now() - cache.fetchedAt < CACHE_TTL_MS) return cache.snapshot;
  }

  if (inFlight && inFlight.userId === userId && !options.force) {
    return inFlight.promise;
  }

  const promise = fetchTeamAccess().then((snapshot) => {
    cache = { userId, snapshot, fetchedAt: Date.now() };
    inFlight = null;
    return snapshot;
  });

  inFlight = { userId, promise };
  return promise;
}

/**
 * Why getTeamAccessClient answered null, for the plan page (#1722).
 *
 * Null means three different things, and the plan page used to read all three
 * as "you are not the admin": a free-pass account (the server answers with
 * `allowlisted` and no team), a request that failed, or no team answer at all
 * (the flag is off). Asked only when the snapshot is null, so the paths that
 * read the snapshot are unchanged.
 */
export type MissingTeamAccess = 'free_access' | 'failed' | 'none';

export async function explainMissingTeamAccess(): Promise<MissingTeamAccess> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return 'failed';
    const response = await fetch('/api/subscription-status', {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (!response.ok) return 'failed';
    const payload = (await response.json().catch(() => null)) as {
      allowlisted?: unknown;
      teamAccess?: unknown;
    } | null;
    if (!payload) return 'failed';
    if (payload.allowlisted === true) return 'free_access';
    // A team answer now means the first lookup failed and this one worked:
    // treat it as a failed load, so Try again reads the real team.
    if (payload.teamAccess) return 'failed';
    return 'none';
  } catch {
    return 'failed';
  }
}

/** The cached answer without triggering a fetch, for a first synchronous paint. */
export function peekTeamAccessClient(userId: string): TeamAccessClientSnapshot | null {
  if (!cache || cache.userId !== userId) return null;
  if (Date.now() - cache.fetchedAt >= CACHE_TTL_MS) return null;
  return cache.snapshot;
}
