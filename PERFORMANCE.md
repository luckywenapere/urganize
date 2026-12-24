# Performance

How app.urganize.app stays fast on a mid-range Android phone on a slow
Nigerian mobile connection, and the budget every change is held to. Written
2026-10-15 during the perf pass (Linear URG-314, v1.147.5 to v1.147.8).

## Budget

Measured from a local `next build` of `apps/web`: for each route, sum the gzip
size of every `/_next/static/*.js` file that `.next/server/app/<route>.html`
references, i.e. what a cold visit downloads before the page works. That
total includes Next's legacy polyfills chunk (~39 KB gzip), which carries
`noModule` and is skipped by every modern browser; `measure.py` reports both
("js gz" and "modern gz"). The budget is held against the full figure.

| What | Budget | 2026-10-15 before | after v1.147.6 | after v1.147.8 | after v1.153.1 | after v1.154.6 | after v1.154.8 | after v1.154.9 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Shared first-load JS, gzip (`/auth`, `/`, `/locked`) | **< 250 KB** | 400-414 KB | 350-362 KB | 321-333 KB (modern browsers 283-295 KB) | 307-318 KB (modern 268-279 KB) | 292-303 KB (modern 254-265 KB) | 258-283 KB (modern 219-245 KB) | 252-278 KB (modern 214-239 KB) |
| `/dashboard` first-load JS, gzip | < 350 KB | 524 KB | 444 KB | 416 KB | 417 KB (modern 378 KB) | 424 KB (modern 386 KB) | 406 KB (modern 368 KB) | 408 KB (modern 369 KB) |
| Other `/dashboard/*` first-load JS, gzip | < 300 KB | 419-475 KB | 372-438 KB | 343-409 KB | 331-402 KB (modern 293-363 KB) | 327-406 KB (modern 289-368 KB) | 307-381 KB (modern 269-343 KB) | 308-383 KB (modern 270-344 KB) |
| Lighthouse mobile (slow 4G, simulated), `/auth` | >= 80 | 47 (LCP 6.1 s, TBT 2.57 s) | 49-65 (LCP 3.4-5.2 s, TBT 1.8-1.9 s) | 86-93 (LCP 1.3-1.5 s, TBT 320-560 ms) | see URG-314 | see URG-314 | see URG-314 | see URG-314 |
| Fonts preloaded on `/auth` | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |

We are still over budget. The table is the target, not a description of today.
A change that grows shared first-load JS by more than 5 KB gzip needs a reason
in its commit message.

## Home on a phone, end to end (2026-12-24, v1.334.10, #1786)

The figure a person feels: from opening `/home` signed in to their own work on
screen. Local production build and local database, Chromium at 390x844 with a
4x slower processor and slow 4G (150 ms, 1.6 Mbps down). The local API answers
faster than production, and the once-a-day opening animation is left out, so
read these as before and after, not as a promise.

| | before | after v1.334.10 |
| --- | --- | --- |
| First open on a phone (nothing saved) | 7.4 s | 4.1 to 5.2 s, mostly about 4.4 s |
| Every open after that | 2.0 s | 1.7 to 1.9 s |
| App code before content, gzip | 941 to 949 KB | 396 to 562 KB |

What was wrong, and the rules that follow:

- **A helper file can carry node:crypto into the browser.** The Billing screen
  read a date helper from `lib/bachs-trial.ts`, which reaches `lib/bachs.ts` and
  its signature check; the browser build then ships a crypto library (~140 KB).
  Screen copy lives in `lib/card-trial-display.ts`. Same shape for a flag:
  `lib/rollout-ideas-flag.ts`, because `lib/rollout-ideas.ts` reaches the planner.
- **The phone frame comes with the workspace; its tabs do not.** `SwipeFrame` is
  a plain import in `WorkspaceFrame`. As a `next/dynamic` it was asked for only
  after React took over. Artists, Team, Assistant, Sessions and Settings are
  separate downloads that start once Home's work has arrived, or after four
  seconds (v1.334.12; before that they shared the line with it, about 0.2 s).
- **`next/dynamic` without `loading` has no boundary of its own.** Whatever is
  above it waits for the download. In the frame that held back the whole screen,
  so every `dynamic()` in `SwipeFrame` and `WorkspaceFrame` that is not already
  inside a `<Suspense>` passes `loading`, even `() => null`. The tabs use
  `lazyScreen` instead, so one that fails to download does not take Home with it.
- **One `import()` site per lazy screen.** Turbopack builds a separate copy of
  the chunks for each place that imports it from a different part of the page.
  A preloader in the root layout downloaded the frame twice.
- **`/home` is three screens at one address** (a drop, Home on a computer, Home on
  a phone). `DashboardPageClient` fetches the one it shows.
- **A new version is fetched in the background.** When the worker's refresh sees a
  newer build it downloads the files that page names, so the next open is not a
  first open again (`warmNextBuild` in `public/sw-offline.js`; skipped on Data Saver).

Guards: `lib/shared-chain-guard.test.ts` ("Home carries only its own code"),
`lib/swipe-nav.test.ts`, `lib/offline/sw-offline.test.ts`.

What is left on a first open is about 2.7 s of download on this line and 1.5 s
of the phone running the code. Until then the page shows the wallpaper and the
old bottom bar, not Home's outline.

The next real step is the wait for sign-in: Home's work is only asked for after
the session, profile and plan checks have answered one after another (about 1 s
here, longer against production). Asking earlier means changing `checkAuth`, where
two session reads at once can sign a person out, so it is not a speed tweak.

## Architecture notes

**Root layout is the shared bundle.** `app/layout.tsx` mounts `AppShell`, which
mounts `TaskUIProvider` and imports `lib/auth-store`. Everything those import
statically ships to every route, `/auth` included. Before adding a static
import anywhere on that chain, ask whether the user needs it before first
paint. If not, use `next/dynamic` or a plain `import()`.
`lib/shared-chain-guard.test.ts` fails if the stores and helpers taken off
the chain in v1.154.x (batch 6) come back as static imports.

**Keep heavy data off the auth-store chain.** The release playbooks
(`lib/release-templates/{single,ep,album}.ts`, ~90 KB minified) used to reach
every page through auth-store -> first-session -> onboarding-readiness ->
release-planning -> loader. Pure helpers now live in
`lib/release-templates/metrics.ts`, `lib/plan-phase.ts` and
`lib/ready-today.ts`. `lib/release-templates/metrics-guard.test.ts` fails if
template data comes back onto that chain.

**Lazy surfaces, warmed on idle.** Task detail pop-up, quick-create modal, the
two completion sheets (`components/tasks/TaskUIProvider.tsx`) and the release
scene panel plus timeline (`components/workspace/WorkspaceView.tsx`) are
separate chunks. Inside the app they are prefetched with `runWhenIdle` only
when `shouldBackgroundPrefetch()` allows it (`lib/connection.ts`: skipped on
Save-Data and 2G), so the first tap still opens instantly.

**Analytics after load.** PostHog (`lib/analytics/client.ts`) imports and
initialises only after `window.load` plus an idle callback. Events captured
earlier queue on the same promise. Surveys are off (`disable_surveys: true`),
which saves a ~33 KB script per page view. The `/urg-relay` first-party proxy
is unchanged and pinned by its test.

**Sentry after load, errors only (URG-372, v1.158.3).** The SDK (~32 KB
gzip) is its own chunk, imported by `lib/monitoring/report.ts` once the page
has loaded and the thread is idle; errors thrown before that are queued and
sent when it arrives. Only that ~1 KB reporter is on the shared chain:
measured +0.6 KB gzip on `/auth`, `/`, `/locked` and `/dashboard`. No
replay, no tracing (`bundleSizeOptimizations` strips them), and
`routeManifestInjection: false`, because the route manifest otherwise inlines
every route into the shared bundle. `lib/monitoring/monitoring.test.ts` fails
if `@sentry/nextjs` becomes a static import on the shared chain.

**Fonts.** Three faces, declared once in `app/layout.tsx`. Space Mono is not
preloaded. The content calendar reads `--font-cc-display` / `--font-cc-mono`,
defined in `globals.css` from the layout's variables. Never call
`next/font/google` outside the root layout.

**Region.** Vercel functions run in `dub1` (`vercel.json`), next to Supabase in
eu-west-1. They used to run in `iad1`, so every database round trip crossed the
Atlantic. Check with `curl -sI https://app.urganize.app/api/version` and look
for `dub1` in `x-vercel-id`.

**`packages/ui` is `"sideEffects": false`.** Its modules only export
components and functions. Do not add top-level side effects there (CSS imports,
global listeners) without removing the flag.

**Browser Supabase client is auth + PostgREST only** (v1.147.8,
`lib/supabase/client.ts`). The browser uses Supabase for auth and a few
profile reads; data goes through `/api`. So `supabase` is a hand-built
`AuthClient` (`@supabase/auth-js`) plus a bare `PostgrestClient`
(`@supabase/postgrest-js`) behind the same `supabase.auth` / `supabase.from`
call sites. Realtime (only the notifications bell) loads on demand through
`getSupabaseRealtime()`. Storage and Functions are never used in the browser.
Rules: never value-import `@supabase/supabase-js` on the shared chain (types
are fine); keep the auth options and storage key identical to `createClient()`
(a different key signs everyone out); keep `@supabase/auth-js` and
`@supabase/postgrest-js` pinned to the installed supabase-js version.
`lib/supabase/client.test.ts` pins all three. Saved ~29 KB gzip on every route.

**Signed-in round trips.** `checkAuth` reads the profile alongside `getUser()`
(the read carries its own token header, so it takes no auth lock; anything that
writes still waits). Every protected API route runs the curator check and the
team-access read in parallel (`app/api/_shared/auth.ts`), and
`getTeamAccessForUser` dedupes concurrent calls and reads owner profiles and
subscription snapshots together. `/api/home` runs the show side (DJ-link waits,
next show's setlist) alongside the catalog load instead of after it, and the
role facts read the roster and the owner's plan together.

**Tried and dropped (v1.147.8): splitting the workspace chrome into its own
chunk.** Moving TopNav, side menu, page bar and bottom bar behind
`next/dynamic` cut `/auth` by ~18 KB but grew `/dashboard` by ~35 KB (modules
duplicated across the new chunk boundary), and without its chunk preloaded it
delayed hydration of the page inside it. Net loss, reverted. The attempt is
kept outside the repo. Revisit only with a split that does not wrap `children`.

**Sign-out reset registry** (v1.153.1, `lib/sign-out-resets.ts`). Each store
that holds one account's data calls `registerSignOutReset(id, reset)` at module
scope, and `SIGNED_OUT` in `lib/auth-store.ts` calls `runSignOutResets()`.
auth-store imports no store, so a page that never loads a store never ships
it. A store that never loaded in the tab holds nothing in memory. What lives
in browser storage outlives the tab, so auth-store still clears those keys by
name on every sign-out (the scene cache key, `clearChatCache()`). Order is
fixed in `SIGN_OUT_RESET_ORDER` ('chappi-history' before 'chappi'). A new
per-account store must register itself; `lib/sign-out-resets.test.ts` pins
the list. Also in v1.153.1: `InviteGate` is `next/dynamic` (ssr:false), the
offline queue flush is a plain `import()`, and shared-chain files import
`@urganize/ui` by subpath (`@urganize/ui/Button`, `/LoadingScreen`, `/Input`,
`/Logo`) instead of the barrel.

**Tried and dropped again (v1.153.1): mounting the workspace chrome from
route layouts.** Moving TopNav, side menu, page bar, bottom bar, search bar
and UrgAns launcher from AppShell into a `WorkspaceFrame` mounted by
`app/dashboard/layout.tsx` and `app/settings/layout.tsx` cut ~25-33 KB gzip
off `/auth`, `/`, `/locked` and onboarding but added ~4-12 KB to the
dashboard routes. Two problems with the server HTML: (1) a page that bails out
of static rendering is caught by `app/loading.tsx`, which now sits OUTSIDE the
frame, so the chrome vanished from `/dashboard/*` first paint (fixable: a
`<Suspense fallback={<RootShellSkeleton />}>` around `children` inside
`<main>` made `/dashboard/tasks`, `/dashboard/home` and `/settings` match prod
exactly); (2) on `/dashboard` the frame's own client-reference chunk load
suspended during prerender, so the root loading boundary streamed the brand
skeleton first and swapped the whole frame in by inline script (`$RC`),
unlike prod. Not fixable without a boundary above the layout, so the move was
reverted. Attempt kept outside the repo. Revisit only if the root
`loading.tsx` goes or the frame stops being a separate client reference.

**Workspace chrome lives in the workspace layouts** (batch 7). Done, by taking
the root `loading.tsx` away. `app/dashboard/layout.tsx` and
`app/settings/layout.tsx` mount `components/app/WorkspaceFrame.tsx` (top bar,
side menu, page bar, bottom bar, `CommandBar`, the UrgAns launcher; same
markup, conditions and order AppShell had), and AppShell hands those routes
their page untouched. Rules that keep the server HTML identical to before:
- **No `app/loading.tsx`.** A root loading boundary wraps every top-level
  segment, layouts included, so anything the frame waits on during prerender
  (its own code arriving) streamed a brand-mark fallback and swapped the frame
  in. With no boundary above the layouts, that wait holds the shell, exactly
  as AppShell's did. The segments that relied on the root fallback (`brief`,
  `invite`, `join`, `locked`, `oauth`, `onboarding`, `redeem`, `release`,
  `start`, `start-trial`, `unsubscribe`) each carry the same `RootShellSkeleton`
  in their own `loading.tsx`. Do not add a root `loading.tsx` back.
- **The frame's own `<Suspense fallback={<RootShellSkeleton />}>` around the
  page inside `<main>`.** `/dashboard`'s `WorkspaceSkeleton` reads
  `useSearchParams`, so it bails out of static rendering itself and the
  bailout climbs past `dashboard/loading.tsx`; this boundary catches it where
  the root one used to, inside the chrome.
- **No `error.tsx` in `app/dashboard` or `app/settings`.** One there made every
  dashboard page without its own `loading.tsx` wait on that file's code during
  prerender; the wait showed `WorkspaceSkeleton`, which bails out, and those
  pages lost their own skeleton from the server HTML. The frame has
  `WorkspacePageErrorBoundary` instead (Next's root boundary now sits outside
  the chrome): it shows the same `AppError` inside `<main>`, rethrows Next's
  redirect / not-found signals, clears on navigation, and loads `AppError`
  only after a crash.
- **One copy of the workspace stores.** The frame side-effect-imports
  `useTaskStore`, `useReleaseStore` and `useSceneDataStore`. A layout's chunk
  group is the parent of its page, its loading fallback and the frame's own
  `next/dynamic` chunks, so they share it; before, each carried its own copy
  (`useTaskStore` three times on `/dashboard`).
- **`WorkspaceSkeleton` imports the dock offset from
  `components/workspace/tasks-pill-dock.ts`, not `TasksPanel`.** That one
  constant pulled the whole tasks panel (search, plan controls, rows, about
  10 KB gzip) into every dashboard route through the loading boundary, and
  Turbopack copied part of it again into the page entry.
Verified on a local build: body markup identical to the previous build on
every prerendered dashboard, settings, auth, onboarding, locked and public
page except for one empty Suspense comment pair (`<!--$--><!--/$-->`) that the
root boundary used to leave on `/`, `/auth*`, `/curator*`, `/payment/callback`
and the 404 page. `/admin/*` changed for the better: its layout used to be
streamed in after a root brand-mark fallback and is now in the first paint.
`lib/shared-chain-guard.test.ts` pins all of the above.

**Task UI engine on demand** (batch 6, `components/tasks/TaskUIProvider.tsx` +
`TaskUIEngine.tsx`). `TaskUIProvider` is now only the context (`openTask`,
`openQuickCreate`, `closeTask`, `isTaskOpen`). Everything behind it (detail
pop-up, quick create, completion sheets, undo toast, the C shortcut, and the
task store and offline queue they use) is `TaskUIEngine`, a `next/dynamic`
chunk (`ssr:false`) mounted from an effect: on `/dashboard*` and `/settings`
right after hydration, anywhere else on the first `useTaskUI()` call or when
the task store asks for a completion surface (`lib/task-ui-demand.ts`, a
module-scope subscription in `stores/useTaskStore.ts`). Calls made before the
engine registers are queued and replayed in order. The engine rendered
nothing on the server before either, so server HTML is unchanged (body markup
byte-identical to main on `/dashboard`, `/dashboard/tasks`,
`/dashboard/home`, `/settings`, `/auth`, `/`, `/onboarding`).

**Other batch 6 moves off the shared chain.** AppShell loads
`useReleaseStore` (which pulls the task and scene stores), `usePlannerStore`
and the first-rollout share offer with `import()` when a create or a
reconnect needs them. auth-store reads `isHardPaywallEnabled` from
`lib/hard-paywall-flag.ts` and clears the first-run records through
`lib/first-run-storage.ts` (keys and clear functions moved there; the owners
re-export them), so `team-billing`, `first-session`, `onboarding-readiness`
and `social-share-offer` left `/auth`. AppShell reads the share flag from
`lib/social-share-flag.ts`. Dictation runs through `useLazyVoiceInput`
(`components/chappi/useLazyVoiceInput.tsx` + `VoiceInputDriver.tsx`): the
real `useVoiceInput` loads only when `NEXT_PUBLIC_FEATURE_URGANS_VOICE` is on,
and the Talk button and call store only when Talk is on. Both are off since
the Oct 16 feature cuts, so neither loads. `NextShowCard` needed nothing: it
is only reachable from `HomeBlocks`, which no route renders since Home v4.

Trade-off (resolved in batch 7): the task, release and scene stores shipped
in the dashboard routes' own chunks, and Turbopack copied them into each
client entry that needed them, so `/dashboard`, `/dashboard/home` and
`/dashboard/urgans` grew ~3-4 KB gzip. The workspace layout now holds one
shared copy (see "Workspace chrome lives in the workspace layouts").

## Known failing tests on main (2026-10-16)

`vitest run` in `apps/web` has 7 failures in 6 files that predate URG-314
batch 5 and come from other work: `editorial-overview-guard`,
`field-border-guard`, `help-copy`, `profile-bio-guard`,
`shell-sidebar-guard` (page bar + side menu, 2 tests) and
`usage-metrics-guard`. A perf change must add none. (`rollout-create-title-guard` also failed on
main after v1.154.6, which wrote AppShell's post-create intake call in a shape
that one guard and `created-rollout-intake` could not both accept; batch 7
fixed it.)

## Service worker (`public/sw-offline.js`)

Live in production (`NEXT_PUBLIC_FEATURE_OFFLINE=true`). Since v1.147.7:

- **Versioned per deployment.** `lib/offline/register.ts` registers
  `/sw-offline.js?v=<NEXT_PUBLIC_BUILD_ID>`. The build id comes from
  `next.config.js` (Vercel deployment id, else commit sha). Each deploy is a
  new script URL, so a fresh worker installs and `activate` deletes every older
  `urganize-offline-*` cache.
- **Stale-while-revalidate app shell.** A navigation to a signed-in app page
  (`/dashboard*`, `/settings`, `/admin`) is answered from the device when the
  cached copy is a static prerendered page (`x-nextjs-prerender: 1`) stamped
  with this worker's build (`x-urg-build`, a header `next.config.js` adds to
  every response). The network copy refreshes the cache in the background.
  Dynamic pages, public pages (`/auth`, `/epk`, `/credits`, `/capture`,
  `/curator`, `/join`, `/invite`) and everything else stay network-first.
- **Immutable chunks** (`/_next/static/*`) are cache-first.
- **Never cached:** `/api/*`, anything cross-origin (Supabase, PostHog), any
  non-GET, any response marked `private` or `no-store`, and any response
  stamped with a different build.
- **Sign-out** (`SIGNED_OUT` in `lib/auth-store.ts`) calls `clearAppCaches()`,
  which deletes every offline cache, so nothing from one account is shown to
  the next on a shared device.
- **Chunk recovery** (`components/providers/ChunkRecoveryBridge.tsx`,
  `lib/chunk-recovery.ts`) calls `purgePageCaches()` before it reloads, so the
  reload fetches current HTML instead of the stale shell that named the
  missing chunk. It waits at most 1 s.
- **Kill switch:** set `NEXT_PUBLIC_FEATURE_OFFLINE` to false. The next load
  registers the push-only `sw.js`, whose `activate` deletes every offline
  cache.
- Tests: `lib/offline/sw-offline.test.ts`.

## Open items (need Oyin or a plan change)

- **Skew Protection** (Vercel Pro). `deploymentId` is already set in
  `next.config.js`. Turning Skew Protection on keeps old chunks reachable after
  a deploy, which makes the chunk-recovery reload rare.
- **Session replay sampling.** PostHog session recording runs for every
  session. A sample rate (set in PostHog project settings) would cut its
  network and CPU cost on slow phones.
- **iOS WebView.** The Expo shell needs app-bound domains
  (`WKAppBoundDomains` listing app.urganize.app) and a new native build before
  WKWebView will run the service worker on iOS. Android WebView already
  supports it.
- **Remaining budget (2026-10-16, after v1.154.8; item 1 done in v1.154.9).** Shared first-load is
  258-283 KB gzip (252-278 KB after v1.154.9) (modern browsers, without the ~39 KB `noModule` polyfills:
  219-245 KB). The floor on every route, measured on `/auth`, is ~168 KB
  gzip modern: React + react-dom + the Next router/runtime + the Turbopack
  runtime ~142 KB, `@supabase/auth-js` ~25 KB; plus the polyfills for the
  full figure (~206 KB). What is left on `/auth` above that, gzip: the chat
  history chunk ~20 KB (`useChappiHistoryStore` + `conversation-history` +
  `packages/pricing` + `report-boundary-error`), the auth page ~17 KB (of
  which `components/icons/house.tsx` 11.9 KB minified), AppShell ~8 KB,
  auth-store ~8 KB, `/auth`'s loading fallback ~6 KB (`next/image` copied
  again because nothing on the root chain uses it any more), the root
  `error.tsx` and 404 entries ~7 KB (`next/link` copied into each), analytics
  ~3 KB. Next cuts, in order:
  1. Done in v1.154.9 (Oyin approved option C after the timing mock):
     `ChappiHistoryBridge` is mounted by `WorkspaceFrame`, not AppShell.
     AppShell only warms the two history requests after sign-in
     (`lib/chappi/history-warm.ts`; the store takes each response once,
     within 20 s), so desktop Home and the phone UrgAns tab open on the last
     chat with no greeting flash (0 of 6 runs each in the local sign-in sim).
     The flag lives in `lib/chappi/history-flag.ts` and auth-store clears the
     browser copy through `lib/chappi/conversation-cache-clear.ts`: Turbopack
     keeps a module whole once a root-chain file imports anything from it,
     so either import alone put `conversation-history` (+ `lib/notes`) back
     on `/auth` (~1.3 KB). Net: -5.2 KB gzip on every signed-out route,
     +1.45 KB on workspace routes (the store's own chunk).
  2. Split `components/icons/house.tsx` (~4 KB gzip on `/auth` and the
     frame). Pending coordination: the side-menu project owns that file.
  3. `next/link` and `next/image` are copied into each sibling client entry
     (page, loading, `error.tsx`, 404) now that no root-chain module uses
     them, ~4-6 KB on `/auth`. Fix only with a real root-chain use, not a
     dummy import.
  4. `NotificationsBell` dropdown on first open (~1-2 KB, dashboard only now
     that the bell left `/auth`).
