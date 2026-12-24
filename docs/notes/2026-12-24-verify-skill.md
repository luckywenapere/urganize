# The verify skill (2026-12-24, #1767)

`.claude/skills/verify/SKILL.md` tells a session when to check its own work on the local app, how to start it (cloud sessions have to start Docker first), what to try in order to break a change, and how to report it. It builds on `pnpm verify` (`2026-12-16-pnpm-verify.md`).

Added with it:

- Flows `sign-up` (signed out) and `plan-page`.
- A seeded account, `lapsed@test.localhost`: owner of "Lapsed Team", whose trial ended yesterday with no plan. `/locked` sends anyone with access back to Home, so the seeded owner could never show the plan page. On a database seeded before this, run `pnpm db:local:seed` once.
- `verify.mjs` blocks the service worker. The first run "passed" `plan-page` with a picture of "You're offline": `sw-offline.js` swaps in that page when a load takes over 5 seconds, which a cold local compile does, and it logs nothing. So `pnpm verify` does not test offline mode. Give every flow a `ready`, and look at the pictures.

## Verified (2026-12-24, clean cloud session)

- Followed the skill from nothing: Docker started, database up in 80 seconds, reset in 68 seconds, all flows run at both sizes, screenshots opened.
- Step 3 found a real bug on its first use: `/locked` never finishes loading for someone who is signed out.
- The `three-tabs-chat` flow looked for the box by its old name ("Message AI"); it now looks for "Message Chappi".
- `plan-page-signed-out` flow added with the fix for #1770 (v1.334.7): `planPageGate` in `lib/plan-page-view.ts` decides loading, sign in or open, and checks for the user before the plan.
