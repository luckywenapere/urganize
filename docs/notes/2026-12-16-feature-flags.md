# One list of feature flags (2026-12-16, #1592)

**Where:** `packages/config/feature-flags.json`. **Held by:** `apps/web/lib/feature-flag-registry.test.ts`.

## What the list says

One line per flag, 82 on 2026-12-16:

- `default`: what the flag does when it is not set. `off` means the code reads it as `=== 'true'`, `on` means `!== 'false'`. This is NOT whether it is on in production. That lives in Vercel: read it with the API (see Deploy Configuration in CLAUDE.md).
- `apps`: which apps read it (`apps/web`, `apps/homepage`, `apps/mobile`, `packages/pricing`).
- `home`: a file that reads it, usually the one with its doc comment.
- `cut: true`: the build forces it off (`apps/web/lib/cut-features.json`, applied in `next.config.js`).

## What the test checks (it reads the real source, not a fixed list)

1. Every flag read in code (outside comments and tests) has a line in the list. The failure prints the line to add.
2. Every line in the list is still read somewhere.
3. Every read agrees on the default. A file reading a flag as `=== 'true'` while another reads it as `!== 'false'` fails, because the two files would disagree whenever the flag is unset.
4. Each flag has at least one read on one line that shows its default. A read split over two lines can't be checked.
5. `apps` and `home` match the code.
6. The flags marked `cut` are exactly the keys of `cut-features.json`, all `"false"`.
7. `turbo.json` covers flags with `NEXT_PUBLIC_FEATURE_*` and Paystack plan codes with `PAYSTACK_PLAN_*`, and lists no single flag or plan code.
8. Every other name `turbo.json` lists is still read somewhere in the source.

Each rule was broken on purpose once and failed (a new flag, a mixed default, a stale entry, a wrong cut mark, a listed flag in turbo.json, a stale turbo name).

## Adding a flag

Read it as `process.env.NEXT_PUBLIC_FEATURE_X === 'true'` (off unless set) or `!== 'false'` (on unless set), with the comparison on the same line. Run the test. It prints the line to add to the list.

## turbo.json, before and after (measured 2026-12-16)

Before: 71 flags listed one by one. 18 flags the code reads were missing (for example `PLANNER_V2`, `TEAM_CHAT`, `TRM_SEND`), and 7 listed flags were read nowhere (5 gone from the code, `HOME` and `EVENTS` left only in comments). Most current Paystack plan codes (the `_PER_MONTH_`, `_PER_YEAR_` and `_V3_` names, and most retention codes) were missing. `SUPABASE_URL` was listed and read nowhere.

After: two patterns. `turbo run build --dry=json` with a made-up `NEXT_PUBLIC_FEATURE_ZZZ` and `PAYSTACK_PLAN_ZZZ` showed both in the build's settings, so the patterns work in turbo 2.3.3.

What the gap cost: turbo runs in strict mode, so a name it does not list is not passed to the build and does not change the cache key. Flags were safe anyway, because turbo adds every `NEXT_PUBLIC_*` name for a Next.js app by itself (the dry run lists the flag under `inferred` too). The Paystack plan codes are read when a request runs, not during the build, so the gap did not break checkout. It was a list that could not be trusted, not a live bug.

## Left alone

- `NEXT_PUBLIC_FEATURE_HOME` and `NEXT_PUBLIC_FEATURE_EVENTS` are named only in comments now. They are not in the list.
- `scripts/dev-local.mjs` still finds flags to switch on by scanning for `=== 'true'`. It could read this list instead; not done here.
