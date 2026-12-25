# The holiday card in the admin composer (2026-12-25, #1824, no flag)

`/admin/emails/new` can dress an email as a holiday card: a picture edge to edge, then the same plain note.

- **A look, not a new template.** `look: 'holiday'` on the announcement (`lib/email/announcement.ts`), so the queue, the daily limit, the unsubscribe link and the log are the ones every admin email uses. A queued row without a look is a plain note.
- **It renders through `EmailLayout`** with the `cover` slot, because every template must (`social-links.test.ts`).
- **The picture** is `public/images/email/holiday-2026.jpg` (1120 by 800, shown at 560). Mail apps load it from the live site, so the local preview shows only its alt text until it is deployed.
- **"Everyone, plus the waitlist"** (`{ kind: 'all' }`) is every account, curators included, and the waitlist, with no repeats. "Everyone" still leaves curators out.
- **It may use more of the day.** A holiday card keeps `HOLIDAY_RESERVE` (25) back instead of `BULK_RESERVE` (50), so it is not still arriving after the holiday. That holds only while every waiting admin email is a holiday card, and only from 08:00 UTC, once the morning run has sent the onboarding emails. The count the composer shows before sending still uses 50.
- **A link can fill it in:** `?audience=all&look=holiday&subject=…&body=…`. It is only a draft; Send and its confirm still stand. A link that names a person can never also mean everyone.
