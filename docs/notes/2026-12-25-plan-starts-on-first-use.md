# A plan starts on its first use (2026-12-25, v1.337.0, #1846, no flag)

Founder decision: when a team buys a plan and has no paid time left, the paid time starts the first time the team uses it, or 7 days after paying, whichever comes first. No free tier came with it.

## How it works

- The rule is `lib/plan-start.ts` (pure). The database half is `lib/plan-start-server.ts`.
- **A future `subscriptions.started_at` means "bought, not started".** `applyTransferPeriod` writes the payment as if the plan starts at the 7-day limit: `started_at` is that moment and `expires_at` is one period after it. There is no new column and no cron. If nobody uses the plan, the limit just arrives.
- The first use moves both dates back to now. It is an update conditional on both dates it read, so two first uses at once move it once and a payment landing in between is kept.
- **What counts as use:** any change the paywall gate lets through (`noteUse` in `app/api/_shared/auth.ts`), by the owner or a teammate, and a message to UrgAns. Reading does not count, and neither do requests the app sends by itself (`NOT_USE` in `lib/plan-start.ts`). **Add a new background POST to that list**, or opening the app will start the clock.
- **Someone who works in more than one team does not start a plan.** A request does not say which team it was for, so their changes could start the wrong one. A teammate who is only in that team does, or the 7 days pass.
- A plan cancelled or paused while it waited keeps the end date it was told.
- The team has full access from the moment it pays, started or not.

## What it covers

- Bachs one-time checkouts, bank transfers, and money recorded by hand with no end date.
- A renewal with time left still goes on the end. A second period bought while waiting keeps waiting, and both are kept.
- Not covered: cards that Bachs or Paystack charge by themselves (their dates decide), an end date the founder types in the admin, and "Mark paid".
- Plans already running are untouched: their `started_at` is in the past.

## Traps

- `expires_at` can move EARLIER once, on the first use. Until then no screen shows an end date: the paid screen and Settings show `planStartLine` instead. The renewal reminder reads `expires_at` when it runs, so it follows the move.
- `bachs_checkouts.period_end` and `payment_invoices.period_end` keep the end date worked out at payment. `subscriptions.expires_at` is the real one.
- If the first-use write fails, the request still goes through and the next change tries again.
