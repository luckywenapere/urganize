# One address: urganize.co for the site and the app (2026-12-18, #1615)

Oyin's call on 18 Dec 2026, the day after urganize.app lapsed (#1611): one
address for everything, and short page names. The app left
`studio.urganize.co/dashboard/...` for `urganize.co/...`.

## How one address serves two apps

There are still two Vercel projects. The domain `urganize.co` belongs to the
product project (`urganize`, builds `apps/web`). That app answers first; an
address it has no page for is passed to the marketing project
(`the-urganization`, builds `apps/homepage`) through `rewrites()` in
`apps/web/next.config.js`.

- `MARKETING_ORIGIN` (env on the `urganize` project) is the marketing
  project's own `*.vercel.app` address. Never set it to urganize.co, which
  would loop. Unset, nothing is rewritten and the app answers alone (local
  dev, previews).
- `beforeFiles`: `/` goes to the marketing home for a browser without the
  sign-in hint cookie (`urganize_in`), or with `?stay`. With the cookie,
  `app/page.tsx` sends the person to `/home`.
- `fallback`: `/:path*` goes to the marketing project. So `/pricing`,
  `/about`, `/changelog`, `/brand` and the rest are the site.
- The marketing app builds with `assetPrefix: "/site-assets"` and
  `images.path: "/site-assets/_next/image"`, so its `_next` files never
  collide with the app's. Next rewrites `/site-assets/_next/*` back to
  `/_next/*` inside the marketing app on its own.

## Clashes, and who wins

| Address | Winner | Note |
|---|---|---|
| `/api/version` | app | the site's is reachable at `/api/site-version` |
| `/api/currency`, `/api/interview`, `/api/signup` | site | the app has no such routes, the fallback carries them |
| `/team` | app (the team page) | the site's page moved to `/about` |
| `/signup` | app (was `/onboarding`) | the site's `/signup` page is gone; `/pricing` is the way in |
| `/login` | app (was `/auth`) | the site's redirect is gone, "Log in" is a plain link |
| `/pitch/:slug`, `/curator`, `/feedback` | app | the site's redirects to the app are gone |
| `/opengraph-image.*`, `/favicon.ico`, `/images/urganize-logo.png` | app | same bytes in both apps |

## Page names

Old addresses forward with a 307 (temporary until Oyin confirms the names),
and the query string survives (`?release=`, `?scene=`, `?settings=`). The
rules are `pathRedirects` in `apps/web/next.config.js`.

| Old | New |
|---|---|
| `/dashboard`, `/dashboard/home` | `/home` |
| `/dashboard/artists` | `/artistes` |
| `/dashboard/<artistId>` and below | `/artistes/<artistId>` |
| `/dashboard/releases` | `/drops` |
| `/dashboard/pitching` | `/push` |
| `/dashboard/distribute` | `/distro` |
| `/dashboard/tasks` | `/moves` |
| `/dashboard/directory` | `/plug` |
| `/dashboard/audience` | `/fans` |
| `/dashboard/credits` | `/funds` |
| `/dashboard/urgans`, `/dashboard/chappi` | `/chappi` |
| `/dashboard/team`, `notes`, `account`, `activities`, `cancel`, `front-desk`, `opportunities`, `relationships`, `sessions`, `trash`, `settings` | the same name at the top |
| `/auth` and below | `/login` and below |
| `/onboarding` | `/signup` |

`/settings`, `/admin`, `/curator`, `/music` and every public share link
(`/k`, `/p`, `/pitch`, `/credits`, `/capture`, `/listen`, `/song`, `/buy`,
`/brief`, `/join`, `/invite`, `/epk/<token>`) kept their names.

Names on the map with no page of their own yet: `/visuals` and `/splits` are
not routes; bare `/epk` and `/shows` go Home.

## Where things live in code

- `app/(workspace)/` is the old `app/dashboard/`: a route group, so the
  workspace layout and skeleton still wrap every page but add nothing to the
  address.
- `lib/workspace-paths.ts` answers "is this an app page?" (`isWorkspacePath`,
  `WORKSPACE_SEGMENTS`). It replaced every `startsWith('/dashboard')`. A new
  folder under `app/(workspace)` must be added to `DASHBOARD_SECTIONS` in
  `lib/artist-page.ts`; `lib/dashboard-sections.test.ts` fails until it is.
  `public/sw-offline.js` repeats the list and a test keeps it equal.
- `lib/app-hosts.ts` and the copy in `next.config.js`: `APP_ORIGIN` is
  `https://urganize.co`, share links carry the same origin (the `go.` host is
  not needed), and `studio.urganize.co` is the one legacy host. A browser on
  it with the hint cookie is still served the app so its session can be
  carried over (`lib/legacy-host-handoff.ts`); everyone else gets a 307 to
  the same path on urganize.co. API paths are never redirected, so webhooks
  that still point at studio keep working.
- The phone app's deep link stays `com.urganize.app://auth/callback` (that is
  what Supabase allows and what installed apps send); `oauthRedirectToPath`
  turns it into `/login/callback`.

## Traps

- **Link preloads need their own rewrite (#1777, 24 Dec 2026).** Vercel turns a
  preload for `/pricing` into `/pricing.segments/_tree.segment.rsc` before the
  rewrites run and passes the headers on too, so the marketing project added
  the ending twice and answered 404. `SITE_PREFETCH_REWRITE` in
  `next.config.js` hands over the plain path. It must stay before the
  catch-all. `next start` does not do this, so only the live site shows it.
- **Order of the cutover matters.** The domain must sit on the `urganize`
  project and `MARKETING_ORIGIN` must be set when this code goes live.
  Otherwise the app forwards studio visitors to urganize.co pages the
  marketing site does not have.
- A new marketing page whose name matches an app page is invisible: the app
  wins. Check `WORKSPACE_SEGMENTS` and `apps/web/app` before naming one.
- The screens still say "rollout" while the address says `/drops`. That is an
  open question for Oyin, not an oversight.
- Not checked on live infrastructure before merge (needs the domain move):
  the two projects serving one origin, the visitor country header reaching
  the site's currency code through the rewrite, the service worker and
  marketing pages, and analytics attribution for site pages.
