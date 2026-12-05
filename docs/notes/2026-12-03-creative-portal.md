# The creative portal (2026-12-03, #1507)

Marketing people (cover art, content, PR, video, ads, influencers) apply and are
approved like playlist curators. A team posts a paid request for a rollout, a
creative picks it, the team pays, the creative delivers, the team approves.
Urganize keeps 20%.

## Decisions (Oyin, 3 Dec; the fourth was mine on his say-so)

1. **Pay at once.** One Paystack payment splits at the moment of payment: the
   creative's share to their subaccount, our fee kept. No wallet, no holding
   money. A job not delivered by two days after its due date is refunded in
   full, and the creative's share is taken back from their next job.
2. **Urganize keeps 20%**, the same as curator pitches
   (`CREATIVE_PLATFORM_FEE_BPS = PITCH_PLATFORM_FEE_BPS`).
3. **All six kinds** from the start.
4. **First to pick gets it** (my call). The team can let that person go within
   the pay window and the job opens again. No bidding, no shortlist.

## How it fits the existing pieces

- **A creative is a curator-portal member plus a `creative_profiles` row.**
  Approval mints the same single-use curator invite (`mintCuratorInvite`), and
  `POST /api/curator/join/[code]` seeds `creative_profiles` from the approved
  `creative_applications` row linked by `invite_id`. An existing curator who
  is approved as a creative too keeps their curator side.
- **Bank details and the Paystack subaccount are the curator's**
  (`curator_payout_accounts`). Nothing new to set up for someone who already
  takes paid pitches.
- **Webhooks route by reference prefix** `urgcreative-`, before the pitch and
  other flows. `payment_events` dedupe is reused.
- **The 15 minute pitch-payments sweep** also runs `runCreativeSweep`: it
  releases a pick nobody paid for after 24 hours (unless a checkout started in
  the last hour), refunds a job nobody delivered, and retries pending refunds.
- **Locks are conditional updates**: picking is `where status = 'open'`,
  starting checkout claims the row, settling a payment claims `picked` to
  `paid`. Two people can never both pick, and a payment can never settle twice.
- **A creative never sees the release id, owner or team**
  (`toCreativeRequestView` builds its view field by field). They see the
  rollout title, artist name and who posted.

## Gates

- Applying and the admin review: `NEXT_PUBLIC_FEATURE_PITCHING` (on).
- Jobs, both sides: `isCreativeJobsEnabled()` in `lib/creative-portal.ts`. On
  wherever pitching is on; `NEXT_PUBLIC_FEATURE_CREATIVE_JOBS=false` turns them
  off. Live since 4 Dec (v1.314.0).
- **Why not the paid pitch switch:** jobs first rode `isPitchPaymentsEnabled()`.
  Paid pitches were cut on 16 Oct (URG-319) and replaced with credits for
  replies (19 Oct); the cut is forced in `next.config.js` through
  `lib/cut-features.json`, which outranks Vercel. So jobs could never go live,
  and a Vercel setting for paid pitches does nothing. A guard test in
  `lib/creative-portal.test.ts` fails if creative code reads that switch again.
- The bank routes (`/api/curator/payouts/{account,banks,resolve}`) open when
  either paid pitches or creative jobs are on (`isPayoutSetupEnabled()`). The
  bank card is `components/curator/PayoutAccountSection.tsx`, shared by the
  curator Earnings page (cut) and the creative's My jobs page.

## Tables (`20261203150000_creative_portal.sql`, applied 3 Dec)

`creative_applications`, `creative_profiles`, `creative_requests`,
`creative_job_payments`, `creative_recoveries`. RLS on all five. Grants:
anon INSERT on applications only; authenticated SELECT on profiles, payments
and recoveries; `creative_requests` has no client grants at all (every read
and write is a service-role route).

## Screens

- `/curator/apply/creative`: the public application.
- `/admin/creative-applications`: approve (returns the join link to send) or
  decline. In the admin menu as "Creatives".
- `/curator/requests` (Jobs) and `/curator/jobs` (My jobs): the creative's
  side, as tabs in the curator portal once they are a creative and jobs are on.
- The rollout menu's **Hire a creative** row opens the `creatives` scene
  (`HireCreativeSection`): post a request, pay, let someone go, approve, ask for
  changes, take it down.

## Not built, on purpose

- **Creatives are not told about new jobs.** The free Resend plan sends 100 a
  day across the whole app. They check the Jobs tab.
- **The Services tab (#1484) is still a mock.** The rollout menu row is the
  entry for now; the Services tab's "Marketing and PR" row should point here
  when it is built.

## Still to try

Nothing has gone through real Paystack yet. Apply as a creative, approve, join,
add bank details on My jobs, post a request from a rollout, pick it, pay,
deliver, approve.
