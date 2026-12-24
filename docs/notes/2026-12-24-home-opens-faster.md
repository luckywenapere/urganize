# Home opens faster on a phone (2026-12-24, v1.334.10, #1786, no flag)

Numbers, causes and rules are in `PERFORMANCE.md`, "Home on a phone, end to end".
Nothing on screen was meant to change.

Traps:

- Screens import card trial wording from `lib/card-trial-display.ts`, never from
  `lib/bachs-trial.ts` (it pulls node:crypto into the browser).
- A new tab in `SwipeFrame` uses `lazyScreen` (`components/app/lazyScreen.tsx`), not
  `next/dynamic`. The other tabs download in the background, and a `dynamic()` that
  fails throws into the one boundary around all of them, so Home would go too.
- After a failed download the bundler answers every later `import()` of that file
  with the same failure and never asks the network again (measured on a production
  build). Trying again in the page cannot work, so `lazyScreen` offers a reload.
  `importWithRetry` has the same limit.
- On a phone `/home`'s own page draws nothing: the frame draws Home. The page only
  starts loading the work and the artists.
- The path sheets behind Continue, and the drop screen (`WorkspaceViewLazy`),
  download when Home is idle (not on Data Saver or 2g). An earlier tap opens a sheet
  that says it is loading.
- `?nav=classic` and `?tabs=two` are saved on the account. Using one in a test
  leaves the seeded owner on the old layout and the `three-tabs` flows then fail.
  Those three flows are phone only: run them with `--phone`.
- Testing the worker on a local `next start`: set `VERCEL_DEPLOYMENT_ID`, or the
  page and the worker get different build ids and nothing is kept. Next also sends
  `x-nextjs-prerender` twice locally, which the worker reads as "1, 1".
