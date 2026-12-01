# Feedback links (#1460)

Private sharing of songs that are not out yet, built around getting honest
feedback. Mocks: `docs/mocks/feedback-links-1460/mock.html` (approved).
Live at merge, no flag.

## What it is

- A **project** belongs to an artist and holds tracks (a single, an EP, demos).
  It lives in a "Get feedback" card on the artist page:
  `/dashboard/<artistId>/feedback/<projectId>`.
- **Who can listen**: Only your team / People you invite (each gets their own
  link, named) / Anyone with the link (one group link, anonymous). No paid tier.
- **Audiences** set the listener screen: A&R or producer, DJ (BPM, key, length,
  hook time, "Would you play this in a set?"), Fans ("You're one of the first N
  people to hear this"). Everyone else gets "Would you play this again?".
- **Listener** (`/listen/<token>`, no account): player with no download, three
  taps saved at the second (🔥 This part, 😴 Lost me, 🔁 Again), the one
  question, tags, an optional voice note up to 30 seconds (written out by AI)
  and an optional comment. All on the player screen, not after it.
- **Report** (`.../feedback/<projectId>/<trackId>`): AI summary, listened /
  finished / would play again / played twice, a retention line with the taps
  on it, tags, what people said (voice notes playable), versions.

## Things worth knowing

- **Masters never leave the team.** WAV and FLAC are turned into a 256 kbps MP3
  in the browser (`lib/feedback/upload.ts`, `@breezystack/lamejs`, LGPL,
  loaded only when a lossless file is picked). Storage only takes compressed
  audio. The listener gets a 30-minute signed URL through a 302, no download
  button.
- **A listener is a random id in their browser** (`urganize.listen.id`),
  hashed with the token into `listener_key`. People, not plays: someone who
  played five times is one listener.
- **New versions keep their links and old feedback.** The link plays the
  newest; each answer records the version it was about.
- **Personal links are never anonymous**, and the listener screen says so.
  Group links are, and say so.
- **Turning a link off** stops it playing; the feedback stays.
- Access reuses `decideReleaseAccess` through the artist (`ensureProjectAccess`).
- Tables: `feedback_projects`, `_tracks`, `_versions`, `_invites`, `_plays`,
  `_reactions`, `_responses`. RLS on, no policies; every path is service-role.
  Migration `20261129150000_feedback_links.sql` (applied 2026-11-29).
- The AI summary uses the `status` surface and is regenerated only when new
  feedback came in since the last one (`summaryIsStale`).

## Not done

- No email or WhatsApp sending from the app: the team copies the link.
- No download, no paid access, no comments thread back to the listener.
- Not tried on a real phone with a real upload; the listener screen was
  checked at 375px with sample data only.
