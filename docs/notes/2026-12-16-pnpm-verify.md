# pnpm verify: look at a screen of the local app in one command (2026-12-16, #1594)

```
pnpm verify --list                      # the flows it knows
pnpm verify rollout activity-page       # phone and desktop
pnpm verify home --phone --keep         # one size, leave the app running
```

For each flow and screen size it signs in as a seeded account, opens the page and saves to `.verify/<flow>/` (gitignored):

- `phone.png`, `desktop.png`: full-page screenshots (390x844 and 1440x900).
- `report.json`: console errors, page errors and failed requests, with the URL it ended on.

It exits 1 when a page threw, logged a console error, or got a server error (5xx or a request that never answered). A 4xx is written to the report but does not fail the run: the app answers 404 on purpose for some things (no saved chat yet, no record for a rollout). The browser's own "Failed to load resource ... 4xx" console line is skipped for the same reason; a 5xx one still fails. It exits 2 when it could not start (bad arguments, no database, no Playwright).

## Local only

- It refuses any `--base` that is not localhost or 127.0.0.1, because it signs in with seeded passwords.
- It needs the local database: `pnpm db:local:start`, then `pnpm db:local:reset` once (see `2026-10-29-local-test-environment.md`).
- If nothing answers on the port, it starts the app with `scripts/dev-local.mjs` (which refuses a Supabase that is not local), waits up to 5 minutes, and stops it at the end. `--keep` leaves it running for the next run. Server log: `.verify/dev-server.log`.
- It answers the cookie banner as "rejected" before the page loads, so the banner does not cover the screenshots.
- Playwright is not a repo dependency. Cloud sessions have it; on your own machine run `npm i -g playwright && npx playwright install chromium` once.

## Flows

`scripts/verify-flows.mjs`, one entry each: a description, the account (`owner` = `owner@test.localhost`, or `null` for signed out), a path (or a function that looks an id up with `ctx.sql`, LOCAL database only), an optional `ready` text or selector that must be visible, and optional `steps(page)`. On 2026-12-16: `sign-in`, `home`, `rollout`, `activity-page`, `artist`. Add a flow for the screen you change.

`ready` only counts a VISIBLE match: phone and desktop layouts both sit in the page, so `text=First Light` matched a hidden copy on the phone until this was added.

## Files

- `scripts/verify.mjs`: the runner (browser, sign-in, starting and stopping the app).
- `scripts/verify-lib.mjs`: the pure rules (arguments, local-only check, what fails a run, flow map checks), tested in `apps/web/lib/verify-script.test.ts`, which also checks that every account and id the flows use is in `supabase/local/seed.sql`.

## Verified (2026-12-16, this container)

- All five flows pass at both sizes; screenshots checked by eye (the rollout plan, the activity page, the artist page).
- Cold run (no app running): 55 seconds for two flows, app started and stopped, no process left.
- `--base https://studio.urganize.app` is refused (exit 2). A flow whose `ready` text never shows fails (exit 1).
- Sign-in: filling the email before the page finished loading wiped it, so the script fills until the value sticks, then waits for the app's own redirect after sign-in before opening the flow.

## If the type check breaks after a run

Once, a dev server stopped while another started (a manual kill during a test) left `apps/web/.next/dev/types/routes.d.ts` half rewritten, and `pnpm check` failed in `web-types` with errors in that file. It is generated: delete `apps/web/.next/dev/types` and run again. The script now waits for the app it started to exit before it finishes. A second cold run did not reproduce it.

## Not done

- The promo-kit recorder (the curator video pipeline) lives on the founder's laptop, not in this repo, so nothing here was built from it. This is a separate, smaller tool for checking screens.
- No video, and no flows for sign-up, the plan wall or other accounts yet.
