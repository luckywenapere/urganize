# The app moves to studio.urganize.app (2026-11-29, #1458)

Founder call, 29 Nov 2026: the product app's main address is now **studio.urganize.app**. team.urganize.app (the main address from 29 Oct, #855) joins app.urganize.app and my.urganize.app as an old address.

## What the code does

- `APP_ORIGIN` in `apps/web/lib/app-hosts.ts` is `https://studio.urganize.app`; `LEGACY_APP_HOSTS` gains `team.urganize.app`. `next.config.js` repeats both (held equal by `lib/host-redirects.test.ts`).
- On team, a browser with the `urganize_in` hint cookie is still served the app, and `lib/legacy-host-handoff.ts` moves its session to studio. Without the cookie, a 307 to the same path on studio before any page loads. `/api` and `/_next` are never redirected.
- The session is also copied into a `.urganize.app` cookie (`lib/supabase/shared-session.ts`, #1386), so studio can read a session made on team directly. The handoff is the backup for browsers that never wrote that cookie.
- go.urganize.app paths now go to studio. `music-host.ts` links from music to the workspace now point at studio.
- The marketing site's app links, the Supabase email templates (icon URL), the phone shell's start URL (`apps/mobile/App.tsx`, takes effect at the next store build; installed builds open team and follow the handoff, since `isFirstPartyUrl` allows any `*.urganize.app`) and docs.json all say studio.

## Outside the code (each needs the founder's yes)

1. Add studio.urganize.app to the Vercel project `urganize` and its DNS record. **Before the deploy.**
2. Supabase Auth: Site URL to studio, add `https://studio.urganize.app/**` to the redirect allowlist, keep team's entry. Google OAuth: add studio as an authorised JavaScript origin. **Before the deploy**, or Google sign-in breaks.
3. Vercel env `NEXT_PUBLIC_APP_URL` (production, sensitive, value not readable) to `https://studio.urganize.app`. It sets payment return links; if left on team, those still work through the handoff.
4. Deploy, then reinstall the five templates in `supabase/templates/` through the Management API.
5. Check `https://studio.urganize.app/auth` returns 200 and a signed-in browser on team lands on studio still signed in.

## Do not

- Set a Vercel domain redirect on team.urganize.app while the handoff exists. It signs people out (proven 28 Oct on app/my). Retire it once its traffic is near zero.
