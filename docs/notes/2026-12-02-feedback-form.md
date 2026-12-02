# The feedback form at /feedback (2026-12-02, v1.303.3, #1481)

Oyin's Google form ("Urganize: 5 quick questions") moved onto our own page,
with the answers in our own table. Mock approved 2 Dec:
`docs/mocks/feedback-form/mock.html`. No flag (founder rule).

- **Addresses.** `urganize.app/feedback` is a temporary redirect (marketing
  `next.config.ts`, `APP_FEEDBACK_URL`) to `studio.urganize.app/feedback`. It
  pointed at the Google form for one day before this.
- **Page:** `app/feedback/` (client page, `noindex`). Open to anyone, signed in
  or not: it is in AppShell's public, chrome-free list, and the paywall and
  card gates only cover `/dashboard` and `/settings`, so a walled account can
  still send feedback. A signed-in sender's Bearer token is sent so the row
  keeps their user id.
- **The look** (founder, same day: "the same design principle as the rest of
  the app"): the app wallpaper shows for everyone on `/feedback`
  (`wallpaperForEveryone` in `lib/appearance.ts`, which the boot script also
  reads), cards are shadcn `Card` plus the new `.app-glass` class (60% fill and
  a blur over the wallpaper, solid without it; `globals.css`, next to the Home
  chat box rule), the real wordmark, DM Sans. shadcn `Input` and `Textarea`
  were added to `components/ui/` byte for byte from the registry.
- **Rules:** `lib/feedback-form.ts` (pure, tested): question 1 is required;
  ticking a way to help asks "How do we reach you?" (email or a phone with 7+
  digits), required only when not signed in; a hidden `website` field catches
  bots (thanked, not saved); the summary, the founder email and the CSV.
- **Route:** `POST /api/feedback`, an open route. At most 5 answers an hour
  per IP, counted on a salted hash; the IP itself is never stored.
- **Table:** `product_feedback_answers` (migration
  `20261202150000_product_feedback_answers.sql`). RLS on, no policies, service role
  only.
- **Email:** each answer goes to `BILLING_ALERTS_EMAIL` through the
  `founder_ops_alert` template (headline plus facts). A failed email never
  fails the form.
- **Admin:** `/admin/feedback` (Numbers, next to NPS): the "very disappointed"
  share against the 40% bar, who will help, every answer (tap a row to read
  all of it), Export CSV. The CSV guards against spreadsheet formulas.

**Not verified:** nothing has been sent to the production table or inbox
yet, and the admin page was not opened signed in. The public page was
checked in a local browser (phone and desktop, light and dark, the missing
question 1 and missing contact errors, the thank-you screen with a stubbed
reply).

**Name trap:** the table was first called `feedback_responses`, which the song
feedback links feature (`20261129150000_feedback_links.sql`) already uses. The
first run in production failed on the index and changed nothing; it was renamed
to `product_feedback_answers`. Never drop `feedback_responses`.
