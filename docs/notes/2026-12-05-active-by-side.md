# Who is active, by side, on the admin Overview (2026-12-05, v1.314.1, #1545)

Founder ask: see whether the paying side (artists, managers, labels) falls
while curators come back. Mock approved: `docs/mocks/active-by-side/mock.html`.
Flag `NEXT_PUBLIC_FEATURE_ADMIN_ACTIVE_BY_SIDE`, on unless `'false'`. Read only.

- **Rules:** `lib/admin-active-by-side.ts` (pure, tested). It calls
  `collectActivity` from `lib/usage-metrics.ts`, which was pulled out of
  `buildUsageMetrics` for this, so "active" is exactly the Metrics weekly
  chart's: did something, opened the app, signed in, or had it on screen.
  Monday to Sunday Lagos weeks, 12 of them. Our own accounts are left out by
  the same exact-email list (`internalAccountEmails`). A test holds the two
  sides' sum equal to the Metrics weekly series.
- **Sides (founder calls):** Curators are `profiles.role = 'curator'`
  (curator-only accounts). Everyone else is "Artists, managers, labels",
  including invited teammates and people who never answered Who are you?.
  A curator who also runs releases (a `curator_profiles` row, role not
  curator) counts on the artist side; the info icon says how many.
- **Came back:** a run of 3 or more active weeks in a row that ends this week
  or last week.
- **Curator list:** curators active in the last 14 Lagos days, newest first,
  with a Draft email link to the admin email page (nothing is sent until Send).
- **Trend note:** runs of 2 or more full weeks (this week is left out since it
  is still going). Amber when the paying side is falling.
- **Why not split artist / manager / label:** `profiles.role` cannot tell them
  apart (Google sign-in writes `artist-manager` by default) and
  `onboarding_persona` is unanswered for part of the base.
- Wiring: `loadUsageMetrics` now also returns its `input`; the Overview route
  reads `curator_profiles.user_id` and builds `bySide`. A failure shows a
  warning card in this part only.

**Deploy note (2026-12-05):** v1.315.0 (`eddd6bd` song page, `7084ced`
version bump) reached `main` with no `[deploy]` in either message, so Vercel
skipped it. It went live with the commit that added this note. Before pushing a
version bump, check its message carries `[deploy]`.
