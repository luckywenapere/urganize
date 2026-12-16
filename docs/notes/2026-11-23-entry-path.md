# The new-user entry path: one hop, one canonical host (2026-11-23, #1380)

_Moved word for word from CLAUDE.md on 2026-12-16 (#1596), to keep that file under its size cap. Text that says "this file", "above" or "below" means CLAUDE.md._

Complaints that people arriving from go.urganize.app and urganize.app could not
get into the app. Measured chain before: `go/<slug>` 308 to team, 308 to
urganize.app (marketing, 260 KB); `go/` 308 to team, 307 to /dashboard, then a
client bounce to /auth. Note: `docs/notes/2026-11-23-redirect-chain.md`.

- **The canonical app address is studio.urganize.app** (founder call, 29 Nov, #1458; it was team.urganize.app from 29 Oct, #855). team.urganize.app, app.urganize.app and my.urganize.app are old addresses; music.urganize.app is the music side's own address (#1378). Marketing's `APP_ORIGIN` says studio. See `docs/notes/2026-11-29-studio-address.md`.
- **go.urganize.app is served by this app, never redirected by Vercel.** `hostRedirects` in `next.config.js`: a source-link slug is one 307 (rewrite to /api/go/<slug>); the bare root goes to /dashboard or /auth by the sign-in hint; any other path is one 308 to the same path on studio.
- **The site root** (`app/page.tsx`) reads the `urganize_in` hint cookie (parent domain, set by `lib/login-cookie.ts`): hint, /dashboard; no hint, /auth; music host, /music. `entryPathForRequest` in `lib/music-host.ts`. /dashboard itself stays a static client page: a server cannot see a localStorage session, so redirecting it would need middleware.
- **Old hosts keep serving the app only to a browser that holds the hint cookie** (so `lib/legacy-host-handoff.ts` can carry its session). Everyone else is redirected (307, so a cached redirect never blocks a later handoff) to the same path on studio before any page loads. `/api` and `/_next` are never redirected: webhook callers may still use those hosts.
- **Do not set a Vercel domain redirect on app or my** while the handoff exists: it signs signed-in people out (proven 28 Oct). Retire them (308 in Vercel, delete the handoff) once traffic is near zero.
