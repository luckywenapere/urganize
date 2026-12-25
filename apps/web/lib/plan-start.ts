// When a bought plan starts (2026-12-25). PURE.
//
// A team that buys a plan with no paid time left does not lose days it did not
// use: the paid time starts the first time the team adds or changes something or
// asks UrgAns, or 7 days after paying, whichever comes first.
//
// HOW IT IS STORED, with no extra column and no cron. The payment is written as
// if the plan starts at the 7-day limit: subscriptions.started_at is that future
// moment and expires_at is one period after it. A future started_at is what
// "not started yet" means. The first use pulls both dates forward. A team that
// never uses it needs nothing to run: the limit simply arrives.
//
// Only for periods we time ourselves (applyTransferPeriod). A card that Bachs or
// Paystack charges by itself follows their dates.
import { advancePeriodEnd, type RecurringPlanId } from '@/lib/billing-plans';

export const PLAN_START_LIMIT_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

function parse(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

/** The moment a plan will start by itself, or null once it has started. */
export function pendingPlanStart(startedAt: string | null | undefined, now: Date): string | null {
  const start = parse(startedAt);
  return start && start.getTime() > now.getTime() ? start.toISOString() : null;
}

/** The dates to write when a plan payment lands. */
export function purchasedPeriod(input: {
  plan: RecurringPlanId;
  interval: string;
  currentStart: string | null;
  currentEnd: string | null;
  now: Date;
}): { startsAt: Date; endsAt: Date } {
  const { plan, interval, now } = input;
  const currentEnd = parse(input.currentEnd);
  if (currentEnd && currentEnd.getTime() > now.getTime()) {
    // Time left: the new period goes on the end. A plan still waiting for its
    // first use keeps waiting.
    const waiting = pendingPlanStart(input.currentStart, now);
    return {
      startsAt: waiting ? new Date(waiting) : now,
      endsAt: advancePeriodEnd(plan, currentEnd, now, interval),
    };
  }
  const startsAt = new Date(now.getTime() + PLAN_START_LIMIT_DAYS * DAY_MS);
  return { startsAt, endsAt: advancePeriodEnd(plan, null, startsAt, interval) };
}

/** The dates after a first use at `now`, or null when there is nothing to start. */
export function periodAfterFirstUse(input: {
  plan: RecurringPlanId;
  interval: string | null;
  startedAt: string | null;
  expiresAt: string | null;
  now: Date;
}): { startsAt: Date; endsAt: Date } | null {
  const { now } = input;
  const waiting = parse(pendingPlanStart(input.startedAt, now));
  const end = parse(input.expiresAt);
  if (!waiting || !end) return null;
  // Moving the end back by the unused wait keeps a second period bought while
  // waiting. A shift across a short month can fall under one calendar period, so
  // never less than that, and never later than the end already promised.
  const shifted = end.getTime() - (waiting.getTime() - now.getTime());
  const onePeriod = advancePeriodEnd(input.plan, null, now, input.interval).getTime();
  return { startsAt: now, endsAt: new Date(Math.min(end.getTime(), Math.max(shifted, onePeriod))) };
}

// Requests the app sends by itself, or that are not work on a team's music:
// opening the app, reading alerts, saving chat history, paying, reporting a problem.
const NOT_USE = [
  '/api/access/',
  '/api/billing/',
  '/api/directory/demand',
  '/api/engagement/',
  '/api/issue-reports',
  '/api/next-moves',
  '/api/notifications',
  '/api/oauth/',
  '/api/onboarding/',
  '/api/push/',
  '/api/team-chat/unread',
  '/api/trial/',
  '/api/urgans/conversations',
];

// The same, for paths with an id in the middle: marking a chat read, and the
// draft a drop's ideas card asks for when the page opens.
const NOT_USE_PATTERNS = [/^\/api\/team-chat\/.+\/read$/, /^\/api\/releases\/[^/]+\/ideas\/brief$/];

/** Does this request count as using the plan? Reading never does. */
export function countsAsPlanUse(method: string, pathname: string): boolean {
  if (['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase())) return false;
  return !NOT_USE.some((prefix) => pathname.startsWith(prefix)) && !NOT_USE_PATTERNS.some((path) => path.test(pathname));
}
