# Artists start as pending (2026-12-26, v1.340.0, #1853, no flag)

Every artist starts as "Pending verification". The team can plan from the first minute. Two things wait until an admin verifies the artist: putting a song on sale, and opening a new public page. Builds on `2026-11-25-artist-verification.md`, and replaces its "it blocks nothing" rule (founder call, 2026-12-26).

## The rules

- All in `lib/artist-verification.ts` (tested). `canGoPublic(status, alreadyOpen)` is the only gate: something new needs `verified`; something already on sale or already open carries on until a take down.
- **Selling:** `PUT` and `PATCH on` at `/api/songs/<id>/sale` answer 403 with `code: 'needs_verification'` and the `lock`. A sale the team stopped counts as new: starting it again waits too, but its sales still show. `SellLockedSheet` says why and opens the proof sheet over itself.
- **Public page:** `ensureReleasePageUrl` does not claim a new address before the artist is verified. The team shares the store smart link until then.
- **Proof** is a screenshot, or an email to `PROOF_EMAIL`. So an admin can verify an artist with no screenshot.
- **Our alert:** each screenshot emails `BILLING_ALERTS_EMAIL`, or `PROOF_EMAIL` when that is not set.
- **Admin** lists every artist, and names other teams that hold the same one (same streaming profile, or same name). It is a hint, nothing acts on it.

## Taken down

Set by an admin, by hand. Nothing is deleted, and Bring back restores it all. It closes the drops, tasks and songs to the team, and the song pages, song sales, listening links, Urganize music and the press kit to everyone. A fan who already paid can still download.

- **Trap:** the team side runs on the Trash read paths. `findDeletedReleaseIds` also returns the drops of a taken-down artist, so a new list of tasks must use it, as it must for Trash. A read of one drop checks `isEmbeddedArtistDown` on `artists(verification_status)`.
- Reminders that fall due while an artist is down are dropped, as for Trash. Later ones still go out after Bring back. Do not hold due ones: the queue is read oldest first, so held rows would block everyone else's.
- A real rename of a verified artist makes it pending again, with a `renamed` row in `artist_verification_events`. A taken-down artist's drops cannot be moved, and the artist cannot be joined into another.
- A failed read of the status never hides anyone, and never opens a new sale.

## Scope

The wait covers song sales and new public pages. Delivery to stores and pitching keep their own steps.
