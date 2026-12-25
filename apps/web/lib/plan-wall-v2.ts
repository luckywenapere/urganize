// Plan wall v2 (#1612): the words and choices on the screen a team sees when
// it must pick a plan. Founder-approved mock: docs/mocks/plan-wall-v2/mock.html.
//
// Pure rules and copy, safe for the client. Every number comes from
// @urganize/pricing or from the team's own facts; nothing here invents a price,
// a limit or a date. The screen is components/billing/PlanWallV2.tsx and the
// facts come from /api/billing/wall-summary.

import {
  ANNUAL_MONTHS_BILLED,
  INTRO_MONTHS,
  PRICING_TIERS,
  PRICING_TIER_ORDER,
  formatMoney,
  PRICE_LIST_VERSION,
  type PriceListVersion,
  getChargePrice,
  getTierPrice,
  getTierPriceIn,
  tierStoresLine,
  type BillingInterval,
  type PricingCurrencyCode,
  type PricingTierId,
} from '@urganize/pricing';
import { dayPriceLine } from './day-price';
import { upgradeTargetFor, type CountableLimitKey } from './entitlements';
import { planFitsUsage, type WallUsage } from './wall-plan';
import { HOME_PATH } from './home-path';

/** On by default since 2026-12-22 (Oyin). NEXT_PUBLIC_FEATURE_PLAN_WALL_V2=false brings back the wall from before. */
export const isPlanWallV2Enabled = (): boolean =>
  String(process.env.NEXT_PUBLIC_FEATURE_PLAN_WALL_V2 ?? '').trim().toLowerCase() !== 'false';

// ---------------------------------------------------------------- the facts

/** The rollout the headline names: the team's next one. */
export type WallRelease = {
  /** The release id, for the paid screen's button (#1683). */
  id?: string;
  title: string;
  /** YYYY-MM-DD, or null when no date is set. */
  releaseDate: string | null;
  /** Steps in the rollout, cancelled ones left out. */
  stepsTotal: number | null;
  /** Steps not done yet. */
  stepsOpen: number | null;
};

/** What moving up costs today, from quotePlanChange. Naira only. */
export type WallUpgradeQuote = {
  /** Naira to pay today. Zero means nothing to pay. */
  amount: number;
  daysRemaining: number;
  /** ISO. The paid-through date, which a move up does not change. */
  periodEndsAt: string;
};

export type WallV2Facts = {
  nextRelease?: WallRelease | null;
  /** ISO. When the paid plan ran out, for a team that is view-only now. */
  planEndedAt?: string | null;
  /** The period the team pays on now. A move up keeps it. */
  planInterval?: BillingInterval | null;
  upgradeQuotes?: Partial<Record<PricingTierId, WallUpgradeQuote>> | null;
};

export type WallSituation = 'first_plan' | 'trial_ended' | 'lapsed' | 'upgrade';

/** Is this the team's first plan, for plan wall v2? Never paid, read from the
 *  server's starting-price months BEFORE any dollar rule zeroes them, so a new
 *  team paying in dollars is a first plan too. */
export function isWallFirstPlan(input: {
  isUpgradeIntent: boolean;
  isReadOnly: boolean;
  state: string | null | undefined;
  /** The server's count, not the wall's currency-adjusted one. */
  serverIntroMonthsLeft: number | null | undefined;
}): boolean {
  return (
    !input.isUpgradeIntent &&
    !input.isReadOnly &&
    input.state === 'walled' &&
    (input.serverIntroMonthsLeft ?? 0) >= INTRO_MONTHS
  );
}

/** One answer to "why is this team here", in the order the old wall asks it. */
export function resolveWallSituation(input: {
  isUpgradeIntent: boolean;
  isReadOnly: boolean;
  isFirstPlan: boolean;
}): WallSituation {
  if (input.isUpgradeIntent) return 'upgrade';
  if (input.isReadOnly) return 'lapsed';
  return input.isFirstPlan ? 'first_plan' : 'trial_ended';
}

// ---------------------------------------------------------------- dates

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parseDay(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "18 Dec", or "18 Jan 2027" when the year is not the one we are in. */
export function wallDate(value: string | Date | null | undefined, now: Date): string | null {
  const date = parseDay(value);
  if (!date) return null;
  const base = `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
  return date.getUTCFullYear() === now.getUTCFullYear() ? base : `${base} ${date.getUTCFullYear()}`;
}

/** The same day one period on, kept inside the month (31 Jan gives 28 Feb). */
export function nextPaymentDay(now: Date, interval: BillingInterval): Date {
  const months = interval === 'annual' ? 12 : interval === 'semiannual' ? 6 : 1;
  const target = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(now.getUTCDate(), lastDay));
  return target;
}

const isTodayOrLater = (day: Date, now: Date): boolean =>
  Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate()) >=
  Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

// ---------------------------------------------------------------- the top

const TITLE_MAX = 28;

/** A long song title would push the headline to three lines on a phone. */
export function wallTitle(title: string): string {
  const clean = title.trim().replace(/\s+/g, ' ');
  return clean.length > TITLE_MAX ? `${clean.slice(0, TITLE_MAX - 1).trimEnd()}…` : clean;
}

const steps = (n: number): string => `${n} ${n === 1 ? 'step' : 'steps'}`;
const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

export type WallHeading = { headline: string; line: string };

export type WallHeadingInput = {
  situation: WallSituation;
  facts?: WallV2Facts | null;
  now: Date;
  /** Moving up only. */
  need?: CountableLimitKey | null;
  currentTier?: PricingTierId | null;
  targetTier?: PricingTierId | null;
  usage?: { artists: number | null; seats: number | null; activeReleases: number | null } | null;
};

function rolloutLine(release: WallRelease, now: Date, which: 'total' | 'open', tail: string): string {
  const n = which === 'total' ? release.stepsTotal : release.stepsOpen;
  const day = parseDay(release.releaseDate);
  const date = day && isTodayOrLater(day, now) ? wallDate(day, now) : null;
  const left = which === 'open' ? ' left' : '';
  if (n && n > 0 && date) return `${steps(n)}${left} to drop day, ${date}. ${tail}`;
  if (n && n > 0) return `${steps(n)}${left}${which === 'total' ? ', planned for you' : ' to do'}. ${tail}`;
  if (date) return `Drop day is ${date}. ${tail}`;
  return tail;
}

function upgradeHeading(input: WallHeadingInput): WallHeading {
  const fallback: WallHeading = { headline: 'Move up a plan.', line: 'Pick the plan that fits your team now.' };
  const { currentTier, targetTier, usage, need } = input;
  if (!targetTier) return fallback;
  const target = PRICING_TIERS[targetTier];
  const to = target.limits;
  const roomLine =
    to.artists !== null && to.seats !== null
      ? `${target.label} holds ${count(to.artists, 'artist', 'artists')} and ${count(to.seats, 'person', 'people')}.`
      : target.contactSales
        ? `${target.label} has no limit on artists, people or drops.`
        : fallback.line;
  if (!currentTier) return { headline: fallback.headline, line: roomLine };
  const from = PRICING_TIERS[currentTier].limits;

  if (need === 'active_releases') {
    const line = to.activeReleases !== null ? `${target.label} runs ${count(to.activeReleases, 'drop', 'drops')} at once.` : roomLine;
    const have = usage?.activeReleases;
    if (from.activeReleases !== null && have != null && have >= from.activeReleases) {
      return { headline: `You have ${from.activeReleases} of ${from.activeReleases} ${from.activeReleases === 1 ? 'drop' : 'drops'} running.`, line };
    }
    return { headline: fallback.headline, line };
  }
  if (need === 'urgans_monthly_actions') {
    const now = PRICING_TIERS[currentTier].urgansMonthlyCredits.toLocaleString('en-US');
    return {
      headline: 'Get more credits each month.',
      line: `${target.label} gives you ${target.urgansMonthlyCredits.toLocaleString('en-US')} a month, up from ${now}.`,
    };
  }
  if (need === 'seats') {
    const have = usage?.seats;
    if (from.seats !== null && have != null && have >= from.seats) {
      return { headline: `You have ${from.seats} of ${from.seats} people on your team.`, line: roomLine };
    }
    return { headline: fallback.headline, line: roomLine };
  }
  // Artists, or a link that did not say which limit: artists is the step the
  // ladder is built around.
  const have = usage?.artists;
  if ((need === 'artists' || !need) && from.artists !== null && have != null && have >= from.artists) {
    return { headline: `You have used ${from.artists} of ${from.artists} ${from.artists === 1 ? 'artist' : 'artists'}.`, line: roomLine };
  }
  return { headline: fallback.headline, line: roomLine };
}

/** The one headline and the one line under it. */
export function wallHeading(input: WallHeadingInput): WallHeading {
  const release = input.facts?.nextRelease ?? null;
  switch (input.situation) {
    case 'upgrade':
      return upgradeHeading(input);
    case 'lapsed': {
      const ended = wallDate(input.facts?.planEndedAt, input.now);
      return {
        headline: ended ? `Your plan ended on ${ended}.` : 'Your plan has ended.',
        line: 'Everything is saved and you can still look. Pick a plan to make changes again.',
      };
    }
    case 'trial_ended':
      if (!release) {
        return { headline: 'Pick up where you left off.', line: 'Everything you made is saved. Pick a plan to carry on.' };
      }
      return {
        headline: `Your drop for “${wallTitle(release.title)}” is waiting.`,
        line: rolloutLine(release, input.now, 'open', 'Pick a plan to carry on.'),
      };
    default:
      if (!release) return { headline: 'Run your music like a pro.', line: 'Pick a plan to start.' };
      return {
        headline: `Your drop for “${wallTitle(release.title)}” is ready.`,
        line: rolloutLine(release, input.now, 'total', 'Pick a plan to open it.'),
      };
  }
}

// ---------------------------------------------------------------- the rows

/** Who a plan is for, in one short line. Numbers come from the plan's limits. */
export function planRowWho(tier: PricingTierId): string {
  const { artists } = PRICING_TIERS[tier].limits;
  switch (tier) {
    case 'solo':
      return 'You and your next drop';
    case 'solo_plus':
      return 'You, dropping often';
    case 'manager':
      return artists === null ? 'A manager with a roster' : `Manager, up to ${count(artists, 'artist', 'artists')}`;
    case 'pro':
      return artists === null ? 'A full roster' : `Roster of up to ${count(artists, 'artist', 'artists')}`;
    case 'label':
      return 'A label with a full roster';
    default:
      return PRICING_TIERS[tier].audience;
  }
}

/** Three ticks for a plan, no more and no fewer. Each is true of the app today
 *  and every number is read from the plan. */
export function planTicks(
  tier: PricingTierId,
  interval: BillingInterval,
  currency: PricingCurrencyCode = 'NGN'
): [string, string, string] {
  const { limits, urgansMonthlyCredits } = PRICING_TIERS[tier];
  const credits = `${urgansMonthlyCredits.toLocaleString('en-US')} credits a month`;
  const people = limits.seats === null ? 'Unlimited people' : count(limits.seats, 'person', 'people');
  const rollouts =
    limits.activeReleases === null
      ? 'unlimited drops at once'
      : `${count(limits.activeReleases, 'drop', 'drops')} at once`;
  const running =
    limits.activeReleases === null
      ? 'Unlimited drops running at once'
      : `${count(limits.activeReleases, 'drop', 'drops')} running at once`;
  const stores = tierStoresLine(tier, currency, interval);
  switch (tier) {
    case 'solo': {
      const helpers = Math.max(0, (limits.seats ?? 1) - 1);
      return ['Every step to drop day, with dates', `Bring ${count(helpers, 'person', 'people')} in to help`, credits];
    }
    case 'solo_plus':
      return [running, stores, credits];
    case 'manager':
      return ['Every artist and drop in one view', `${people}, ${rollouts}`, credits];
    case 'label':
      // No stores line: a Label deal is agreed with a person, not picked by period.
      return ['Unlimited artists and people', 'Unlimited drops at once', credits];
    default:
      return [`${people}, ${rollouts}`, PRICING_TIERS[tier].includesDistribution ? stores : running, credits];
  }
}

/** The small band on the plan we suggest. */
export function wallBandText(
  situation: WallSituation,
  persona: string | null | undefined,
  tier?: PricingTierId | null
): string {
  if (situation === 'upgrade') return 'Next step up';
  // Label is suggested only because the team is too big for the rest (wallOffer).
  if (tier === 'label') return 'Fits your team';
  if (persona === 'independent_artist') return 'Recommended for artists';
  if (persona) return 'Recommended for managers';
  return 'Recommended';
}

/** The plans a team moving up can pick: the ones above its own. */
export function plansAbove(current: PricingTierId | null | undefined, offered: readonly PricingTierId[]): PricingTierId[] {
  const rank = current ? PRICING_TIER_ORDER.indexOf(current) : -1;
  return offered.filter((tier) => PRICING_TIER_ORDER.indexOf(tier) > rank);
}

/** The plans the wall shows and the one it suggests. Usually what checkout can
 *  charge, untouched. When no plan on sale holds the team, or it is moving up
 *  from the biggest one, Label joins the list and is the one suggested (#1688):
 *  the wall used to open on Solo, the plan that fits such a team least. Label is
 *  never charged here; see wallTalk. Unknown counts never add it. */
export function wallOffer(input: {
  offered: readonly PricingTierId[];
  /** pickWallPlan's answer. */
  recommended: PricingTierId | null;
  isUpgrade: boolean;
  currentTier: PricingTierId | null | undefined;
  need: CountableLimitKey | null | undefined;
  usage: WallUsage | null | undefined;
}): { offered: readonly PricingTierId[]; recommended: PricingTierId | null } {
  const { offered, recommended, isUpgrade, currentTier, need, usage } = input;
  const topOfLadder =
    isUpgrade && !!currentTier && currentTier !== 'label' && upgradeTargetFor(currentTier, need ?? undefined) === 'label';
  const tooBig = !offered.some((tier) => planFitsUsage(tier, usage));
  if (offered.length === 0 || offered.includes('label') || !(topOfLadder || tooBig)) return { offered, recommended };
  return { offered: [...offered, 'label'], recommended: 'label' };
}

export type WallChoices = {
  /** The plans the person can pick, in pricing order. */
  choices: PricingTierId[];
  /** True when the wall shows the team's plan now above the plans it can move to. */
  moveUp: boolean;
  /** True when the tap is a change of a paid plan, charged as the difference
   *  for the days left (TeamWall's isPlanChangeForTeam). False means checkout
   *  at the full price, even for a team that came to move up. */
  prorated: boolean;
  /** Whether the Monthly / Yearly switch shows. A prorated change keeps the
   *  period already paid for, so it does not. */
  showPeriod: boolean;
  /** The period prices are shown in. */
  displayInterval: BillingInterval;
  /** The period sent with the tap. Null means "the period the team pays on
   *  now", for the server to read, because the wall could not. */
  payInterval: BillingInterval | null;
};

/** Which plans the wall offers and how the tap is charged. One place, so the
 *  rows, the switch and the line under the button cannot disagree. */
export function wallChoices(input: {
  situation: WallSituation;
  currentTier: PricingTierId | null | undefined;
  offered: readonly PricingTierId[];
  /** TeamWall's isPlanChangeForTeam: the tap changes a paid plan. */
  isPlanChange: boolean;
  /** The period the team pays on now, when the server sent it. */
  planInterval: BillingInterval | null | undefined;
  /** The switch's period. */
  selectedInterval: BillingInterval;
}): WallChoices {
  const above = input.situation === 'upgrade' ? plansAbove(input.currentTier, input.offered) : [];
  // Nothing above (a team that resolves to the top plan, such as comped or
  // grace): offer every plan rather than a wall with no button.
  const moveUp = above.length > 0;
  const choices = moveUp ? above : [...input.offered];
  const prorated = moveUp && input.isPlanChange;
  if (!prorated) {
    return {
      choices,
      moveUp,
      prorated,
      showPeriod: true,
      displayInterval: input.selectedInterval,
      payInterval: input.selectedInterval,
    };
  }
  return {
    choices,
    moveUp,
    prorated,
    showPeriod: false,
    displayInterval: input.planInterval ?? input.selectedInterval,
    payInterval: input.planInterval ?? null,
  };
}

/** The plan the band sits on: the one we suggest, so it is the plan that opens
 *  picked. The first choice only when we suggest nothing on the list. */
export function wallBandTier(
  recommended: PricingTierId | null | undefined,
  choices: readonly PricingTierId[],
  moveUp: boolean
): PricingTierId | null {
  if (recommended && choices.includes(recommended)) return recommended;
  return moveUp ? (choices[0] ?? null) : null;
}

/** "₦15,000" and "/month", plus "₦12,500 a month" under a yearly price. */
export function planRowPrice(
  tier: PricingTierId,
  interval: BillingInterval,
  currency: PricingCurrencyCode,
  priceList: PriceListVersion = PRICE_LIST_VERSION
): { amount: string; per: string; monthly: string | null } | null {
  // A sales-led plan (Label) shows no price anywhere, whatever the data holds.
  if (PRICING_TIERS[tier].contactSales) return null;
  const price = getTierPriceIn(tier, interval, currency, priceList);
  if (!price) return null;
  const per = interval === 'annual' ? '/year' : interval === 'monthly' ? '/month' : '/6 months';
  const monthly = interval === 'annual' ? `${formatMoney(Math.round(price.amount / 12), currency)} a month` : null;
  return { amount: formatMoney(price.amount, currency), per, monthly };
}

/** What the plan costs by the day, under the price of the picked plan. */
export function planRowDay(
  tier: PricingTierId,
  interval: BillingInterval,
  currency: PricingCurrencyCode,
  priceList: PriceListVersion = PRICE_LIST_VERSION
): string | null {
  return dayPriceLine({ tier, interval, currency, amount: getTierPriceIn(tier, interval, currency, priceList)?.amount });
}

/** The one thing we cannot do, said before the offer. It must stay true: we do
 *  deliver to stores on some plans, but nobody can promise streams. */
export const WALL_HONEST_LINE = 'Urganize can’t promise you streams. It gets you ready for drop day.';

/** "2 months free", from the same number the price uses. */
export const YEARLY_SAVING = `${12 - ANNUAL_MONTHS_BILLED} months free`;

// ---------------------------------------------------------------- the button

const every = (interval: BillingInterval): string =>
  interval === 'annual' ? 'year' : interval === 'monthly' ? 'month' : '6 months';

export type WallCharge = {
  button: string;
  /** The amount and day of the first charge, shown in bold. */
  lead: string;
  /** What happens after it. */
  rest: string;
};

/** The button and the line under it for a team buying a plan. */
export function wallCharge(input: {
  tier: PricingTierId;
  interval: BillingInterval;
  currency: PricingCurrencyCode;
  introMonthsLeft: number;
  priceList?: PriceListVersion;
  now: Date;
}): WallCharge | null {
  const { tier, interval, currency, now } = input;
  if (PRICING_TIERS[tier].contactSales) return null;
  const name = PRICING_TIERS[tier].label;
  const today = wallDate(now, now);
  const next = wallDate(nextPaymentDay(now, interval), now);
  if (currency === 'USD') {
    // A dollar payment covers one period and does not renew by itself (#1120).
    const price = getTierPriceIn(tier, interval, 'USD');
    if (!price) return null;
    const amount = formatMoney(price.amount, 'USD');
    return {
      button: `Pay ${amount} for ${name}`,
      lead: `${amount} today, ${today}.`,
      rest: `Covers you to ${next}. It will not renew by itself. We remind you first.`,
    };
  }
  const charge = getChargePrice(tier, interval, input.introMonthsLeft, input.priceList);
  const full = getTierPrice(tier, interval, input.priceList);
  if (!charge || !full) return null;
  const amount = formatMoney(charge.amount, 'NGN');
  // A starting price is one payment; say what the next one is.
  const after = charge.amount === full.amount ? '' : `${formatMoney(full.amount, 'NGN')} on `;
  return {
    button: `Pay ${amount} for ${name}`,
    lead: `${amount} today, ${today}.`,
    rest: `Next payment ${after}${next}, then every ${every(interval)}. Cancel any time.`,
  };
}

/** The button and the line under it for a plan that is a conversation, not a
 *  checkout (Label). Null for a plan the wall can charge. */
export function wallTalk(tier: PricingTierId): WallCharge | null {
  if (!PRICING_TIERS[tier].contactSales) return null;
  return {
    button: 'Talk to us on WhatsApp',
    lead: 'Nothing to pay now.',
    rest: 'Tell us about your team and we agree a price with you.',
  };
}

/** The button and the line under it for a team moving up. With no quote the
 *  line states the rule and names no amount. */
export function wallUpgradeCharge(input: {
  tier: PricingTierId;
  interval: BillingInterval;
  currency: PricingCurrencyCode;
  quote: WallUpgradeQuote | null | undefined;
  priceList?: PriceListVersion;
  now: Date;
}): WallCharge {
  const { tier, interval, currency, quote, now } = input;
  const name = PRICING_TIERS[tier].label;
  const full = getTierPrice(tier, interval, input.priceList);
  if (currency !== 'NGN' || !quote || !full) {
    return {
      button: `Move to ${name}`,
      lead: 'You pay only the difference',
      rest: 'for the days left in your period. Your payment date stays the same.',
    };
  }
  const ends = wallDate(quote.periodEndsAt, now);
  const then = `Then ${formatMoney(full.amount, 'NGN')} on ${ends} and every ${every(interval)}. Cancel any time.`;
  if (quote.amount <= 0) {
    return { button: `Move to ${name}`, lead: 'Nothing to pay today.', rest: then };
  }
  const amount = formatMoney(quote.amount, 'NGN');
  return {
    button: `Pay ${amount} and move to ${name}`,
    lead: `${amount} today, ${wallDate(now, now)},`,
    rest: `for the ${count(quote.daysRemaining, 'day', 'days')} left. ${then}`,
  };
}

/** How they can pay online. The founder's offer sits beside it (FounderOffer). */
export function wallSmallPrint(currency: PricingCurrencyCode): string {
  return currency === 'USD' ? 'Pay by card.' : 'Card or bank transfer.';
}

// ---------------------------------------------------------------- the server's pick

export type WallReleaseRow = { id: string; title: string; release_date: string | null; created_at: string };

/** Which rollout the headline names: the one with the nearest day still to
 *  come, or the newest one when none has a day ahead. */
export function pickWallRelease<Row extends WallReleaseRow>(rows: readonly Row[], now: Date): Row | null {
  if (rows.length === 0) return null;
  const upcoming = rows
    .filter((row) => {
      const day = parseDay(row.release_date);
      return day !== null && isTodayOrLater(day, now);
    })
    .sort((a, b) => String(a.release_date).localeCompare(String(b.release_date)));
  if (upcoming.length > 0) return upcoming[0];
  return [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
}

// ---------------------------------------------------------------- after paying (screen 8, #1683)

/** The rollout the wall named, kept in the tab while the person pays. */
export type PaidRollout = { id: string; title: string };

/** sessionStorage key: the wall writes it before checkout, the payment page reads it. */
export const PAID_ROLLOUT_KEY = 'urganize.wall.paid_rollout';

export function keepPaidRollout(rollout: PaidRollout): string {
  return JSON.stringify({ id: rollout.id, title: rollout.title });
}

export function readPaidRollout(raw: string | null | undefined): PaidRollout | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<PaidRollout> | null;
    if (!value || typeof value.id !== 'string' || !value.id || typeof value.title !== 'string' || !value.title.trim()) {
      return null;
    }
    return { id: value.id, title: value.title };
  } catch {
    return null;
  }
}

export type PaidScreen = { title: string; line: string; button: string; href: string };

/** "You are on Pro": what was paid, the next payment, and one way into the work.
 *  Anything not known is left out rather than guessed. */
export function paidScreen(input: {
  plan: string | null | undefined;
  /** payments.amount, in kobo. Naira only: the wall's dollar path is Bachs. */
  amountMinor: number | null | undefined;
  /** ISO: the paid-through date the server set. */
  nextPaymentAt: string | null | undefined;
  rollout: PaidRollout | null | undefined;
  now: Date;
}): PaidScreen {
  const tier = input.plan && input.plan in PRICING_TIERS ? PRICING_TIERS[input.plan as PricingTierId] : null;
  const parts: string[] = [];
  if (typeof input.amountMinor === 'number' && Number.isFinite(input.amountMinor) && input.amountMinor > 0) {
    parts.push(`We received ${formatMoney(Math.round(input.amountMinor / 100), 'NGN')}.`);
  }
  const next = wallDate(input.nextPaymentAt, input.now);
  if (next) parts.push(`Next payment: ${next}.`);
  parts.push('Your receipt is in your email.');
  const rollout = input.rollout ?? null;
  return {
    title: tier ? `You are on ${tier.label}` : 'Your plan is active',
    line: parts.join(' '),
    button: rollout ? `Open “${wallTitle(rollout.title)}”` : 'Open Home',
    href: rollout ? `/home?release=${encodeURIComponent(rollout.id)}` : HOME_PATH,
  };
}
