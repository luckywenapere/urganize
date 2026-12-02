# UrgAns playbooks (2026-11-29, #1448, flag `NEXT_PUBLIC_FEATURE_PLAYBOOKS`, starts off)

Urganize's own know-how, written as short cards, used in the AI's answers. Oyin asked for the AI to cover marketing, design, operations, community, brand strategy, music business, promotion and negotiation, and to keep getting better from what we live through. Mock: `docs/mocks/urgans-playbooks/mock.html` (v2, built from the app's own parts). Approved 29 Nov, with five decisions:

1. The team drafts cards; only a publisher makes one live (`PLAYBOOK_PUBLISHER_EMAILS`).
2. Promotion, Marketing, Music business and Negotiation go live first; Design, Operations, Community and Brand strategy stay drafts until Oyin fills them.
3. Sharing a team's lesson with Urganize is off unless they tick it (lessons are not built yet, see below).
4. Every answer that used a card shows "From the Urganize playbook" with the cards.
5. Claude drafts about 10 starter cards per live area, as drafts, for Oyin to correct.

## Why cards and not retraining

A card is fixed the same day, works with whatever model the AI runs on, and costs nothing per turn beyond a few hundred tokens. Retraining a model is slow, costly and hard to undo. Matching is plain keywords (`pickPlaybookCards`), not embeddings: the cards are few and written by us, a plain match is predictable and testable, and a miss is fixed by adding a word to the card.

## How it works

- **Tables** (`supabase/migrations/20261129120000_urgans_playbooks.sql`, new tables only): `playbook_cards` (area, title, the five parts: when, what we do, why, in Nigeria, mistakes; where it comes from; keywords; status draft | live | archived; who published and when) and `playbook_feedback` (thumbs up keeps only card ids; thumbs down also keeps reason, note, question and answer, status open until fixed or dismissed; a check constraint holds both rules). RLS on, no policies: service-role routes only. Explicit grants.
- **Starter cards** (`20261129120100_urgans_playbooks_starter_cards.sql`): 40 drafts, 10 per live area, from general know-how, `source_note` says so. Skips itself if any card exists. None is used until published.
- **Rules** (`lib/playbooks.ts`, tested in `playbooks.test.ts`): areas, `pickPlaybookCards` (live cards only, at most 3; a one-word keyword scores 1, or 2 when it is also in the title; a phrase or hyphenated keyword scores 2 ignoring spaces and hyphens; a card needs 2), `playbookPromptBlock`, card and feedback validation, `canPublishPlaybooks`.
- **Database side** (`lib/playbooks-server.ts`): live cards cached a minute per server, feedback insert, admin reads and writes. A non-publisher's edit of a live card turns it back into a draft. Status and flag changes move with `.neq`/`.eq` guards and report zero rows as "changed since you loaded".
- **The AI turn** (`app/api/urgans/route.ts`): with the flag on and no confirmed action, the last user message picks cards, their block is added to the system prompt, and the response carries `playbookCards`. A failed card read answers without cards. The cards ride the message (`ChappiMessage.playbookCards`) and are saved with the chat (`conversation-history.ts`), like `briefSections`.
- **Chat** (`components/chappi/PlaybookAttribution.tsx`): the source line inside the answer bubble, a chip per card opening the card sheet (`GET /api/urgans/playbooks/cards/[cardId]`, live cards only), and the "What was off?" sheet on thumbs down (`POST /api/urgans/playbooks/feedback`). On an answer with cards, thumbs up sends the card ids, and thumbs down shows as chosen only after the flag is sent. Both routes use `requireUrgansAccess`, so they sit under `app/api/urgans/` (the credits guard allows it nowhere else).
- **Admin** (`/admin/playbooks`, `app/api/admin/playbooks`): areas, cards per area with 30-day votes, the review list (Fix the card, Mark fixed, Dismiss) and the editor sheet. Publish saves the text first, then sets live, and refuses a card without "What we do" or keywords. Menu entry under Tools with a red count of open flags (`playbookFlags` in `readAdminAttention`).
- **Copy** says "the AI", never "UrgAns" (`urgans-name-guard.test.ts`). The 403 for a non-publisher names Oyin.

## To switch it on

1. Apply both migrations (the second after the first).
2. Set `PLAYBOOK_PUBLISHER_EMAILS` on Vercel `urganize` to Oyin's admin email. Unset means nobody can publish.
3. Oyin corrects and publishes starter cards in `/admin/playbooks`.
4. Set `NEXT_PUBLIC_FEATURE_PLAYBOOKS=true` and deploy. Off, the routes 404, the AI reads no cards and saved answers show no line.

## Not built yet (on purpose)

- **Lessons after a release** (mock screen 4) and the Shared lessons tab: needs its own table and the review recap's numbers. Next step.
- Design, Operations, Community and Brand strategy starter cards (decision 2: Oyin fills those).
- Matching by meaning. Revisit only if real flags show keyword misses the cards' words cannot fix.

## Verified

- Measured: `vitest` green on `playbooks.test.ts` (22), the saved-chat tests, the admin menu tests, the name and credits guards; `tsc` clean; both migrations applied to a throwaway local Postgres 16 (tables, constraints, starter insert, the skip on a second run, the feedback check constraint refusing a thumbs up with a question). The 40 starter cards picked the right card for 9 of 10 sample questions and none for app commands ("Set the release day", "Create a rollout", "Add a track").
- Not verified: a real model turn using cards, the chat and admin screens in a browser, and anything on production.
- Known miss: "How should we spend ₦500k on marketing this single?" picks no card (only "spend" matches). Fix by adding words to the budget card, not by loosening the rule.

## Lessons after a release (2026-12-02, #1477, v1.303.0)

Mock screens 4 and 6, approved 29 Nov. A week after a rollout's release day the
AI offers ONE lesson from it, in a "Suggested lesson" card above the chat box.

- **Only real signals.** The mock's "540 link clicks" cannot be real: Urganize
  reads no streaming or link data. A lesson is built from the "Done. How did it
  go?" answers and their notes, key activities that ran 2 or more days late or
  were on time, and the post-release review's "change next time" answer. On-time
  work alone is not offered as a lesson.
- **Once per rollout, ever.** `playbook_lessons.release_id` is unique; offered
  from 7 to 60 days after release, never for a test or archived rollout. Written
  by the AI (surface `outcome`, not metered) with a template fallback.
- **Saved lessons stay with the team.** `owner_user_id` is the rollout owner, and
  `/api/urgans` adds the team's last 5 saved lessons (by `releaseOwnerIds`) to
  the instructions. A lesson never reaches another team's answers.
- **Sharing is off until ticked** (decision 3). Ticking stores a copy with the
  artist and release names, handles, links, emails and every number removed
  (`anonymizeLesson`), with `share_status = pending`.
- **Admin:** `/admin/playbooks` has a "Shared lessons" tab. "Add as a draft card"
  makes a DRAFT (never live) that a publisher still finishes and publishes;
  "Dismiss" closes it. Claimed first, so two admins cannot both add one.
- **Who may answer:** anyone with write access to the rollout; guests may not.
- Migration `20261202120000_playbook_lessons.sql`, applied 2026-12-02 (RLS on,
  no policies).
- Not seen live yet: no rollout has reached day 7 with a lesson on a real
  account at merge time, so the first real card is still to be watched.
