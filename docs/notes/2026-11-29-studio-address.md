# The app moves to studio.urganize.co (2026-11-29, #1458)

Founder call, 29 Nov 2026: the product app's main address is now **studio.urganize.co**. team.urganize.app (the main address from 29 Oct, #855) joins app.urganize.app and my.urganize.app as an old address.

## What the code does

- `APP_ORIGIN` in `apps/web/lib/app-hosts.ts` is `https://studio.urganize.co`; `LEGACY_APP_HOSTS` gains `team.urganize.app`. `next.config.js` repeats both (held equal by `lib/host-redirects.test.ts`).
- On team, a browser with the `urganize_in` hint cookie is still served the app, and `lib/legacy-host-handoff.ts` moves its session to studio. Without the cookie, a 307 to the same path on studio before any page loads. `/api` and `/_next` are never redirected.
- The session is also copied into a `.urganize.co` cookie (`lib/supabase/shared-session.ts`, #1386), so studio can read a session made on team directly. The handoff is the backup for browsers that never wrote that cookie.
- go.urganize.co paths now go to studio. `music-host.ts` links from music to the workspace now point at studio.
- The marketing site's app links, the Supabase email templates (icon URL), the phone shell's start URL (`apps/mobile/App.tsx`, takes effect at the next store build; installed builds open team and follow the handoff, since `isFirstPartyUrl` allows any `*.urganize.co`) and docs.json all say studio.

## Outside the code (done 29 Nov 2026)

1. Done. studio.urganize.co added to Vercel project `urganize`, CNAME `studio` to `890bb18ab284a954.vercel-dns-017.com.` at Namecheap. Vercel config `misconfigured: false`, HTTPS 200.
2. Done. Supabase Auth Site URL is `https://studio.urganize.co`, `https://studio.urganize.co/**` added to the allowlist, every old entry kept. Google OAuth client (`...4ke4li3tssr512ssppqj2vf91h6q056g`, project Urganize, owned by a different Google account than the founder's main one) has `https://studio.urganize.co` as a JavaScript origin; redirect URI unchanged.
3. Done. `NEXT_PUBLIC_APP_URL` (production, sensitive) is `https://studio.urganize.co`. Supabase Vault `urganize_app_url` (morning-brief pg_cron) changed from `https://app.urganize.app` to studio after the deploy.
4. Done. Deployed as v1.301.1 (PR #1464). The five templates in `supabase/templates/` reinstalled through the Management API and checked equal to the repo. Read files with UTF-8: a script that did not garbled the invite subject's apostrophe for about a minute.
5. Measured after deploy: studio /auth 200; team /dashboard without the hint cookie 307 to studio, with it 200 (handoff); go/anything 308 to studio; team /api/version 200 with no redirect; urganize.co/login 307 to studio /auth. Google sign-in on studio and the signed-in handoff from team are for the founder to try in a real browser.

## Do not

- Set a Vercel domain redirect on team.urganize.app while the handoff exists. It signs people out (proven 28 Oct on app/my). Retire it once its traffic is near zero.
