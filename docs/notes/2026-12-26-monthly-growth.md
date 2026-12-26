# Monthly growth on the admin Overview (2026-12-26, #1863, internal, no flag)

Founder ask: show the monthly growth rate in the headline numbers of `/admin`, and open it to see the rate for every month since launch.

- **What it measures.** New people in the period, divided by the people we already had when it started. The tile uses the last 30 days, always a full period, so the first days of a month never read as a drop. The list uses Lagos calendar months from the first account to now; the current one says "so far".
- **One rule, one place.** `lib/monthly-growth.ts` (pure, tested), called from `buildUsageMetrics`, so it counts the same people as the People tile: our own accounts are left out. No new read, no migration.
- **Limits.** Deleted accounts leave no row, so past months count only people who are still here. An account with no date is in the total, not in any month. The first month has no rate.
- **Not the same as** `/admin/metrics#growth` (`lib/account-months.ts`), which counts every account including ours, in UTC months.
- **Trap when testing.** Under `pnpm dev:local`, closing any admin Sheet can go Back a page: React's development double mount registers the Back entry twice. With strict mode off, as in a real build, it stays on the page.
