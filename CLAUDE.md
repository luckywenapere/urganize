# CLAUDE.md

This file is the source of truth for AI coding assistants working in this repository. Read it before making any structural decisions. If anything here conflicts with what you find in the code, this file wins for *intent*; the code wins for *current reality*. When they disagree, surface the conflict rather than silently picking one.

---

## How this file is organised (2026-10-22, shortened 2026-12-24)

This file holds only rules that apply to every session. Everything about one feature (how it works, why, its traps, what was verified) lives in its own file under `docs/notes/`, indexed in `docs/notes/README.md`. The long version of this file, with the history behind each rule, is `docs/notes/2026-12-24-claude-md-long-version.md`.

- **Before you touch a feature, read its note.** Search `docs/notes/README.md`, or grep `docs/notes/` for the feature name, flag, route or table name. Notes record traps that the code alone does not show.
- **A code comment or note that points at a section of this file you cannot find** means the long version, or the note with that heading in `docs/notes/README.md`.
- **New feature notes go in a new `docs/notes/YYYY-MM-DD-slug.md` file plus one line in the index**, never here. Keep this file under about 40,000 characters: a rule goes in only if every session needs it, in one or two sentences, with the story in a note.
- **Read when relevant:**
  - Who can see what, and what always needs Oyin's yes: `docs/SECURITY.md`
  - Working alone, overnight or on a schedule: `docs/notes/2026-12-24-unattended-work.md`
  - Database types, `pnpm db:types` and the typed Supabase client: `docs/notes/2026-12-16-database-types.md`
  - Feature flags (every flag, its default and the cut list are in `packages/config/feature-flags.json`, held to the code by a test): `docs/notes/2026-12-16-feature-flags.md`
  - Seeing a change in the local app: `docs/notes/2026-12-16-pnpm-verify.md` and the `verify` skill
  - Scope, what is in or out, the sanctioned expansions: `docs/notes/v1-scope.md`
  - AI providers, models, UrgAns transport, the confirmation gate: `docs/notes/ai-integration.md`
  - Hosting, Vercel limits, crons, the deploy rate limit: `docs/notes/deployment.md`
  - Web, mobile and desktop architecture: `docs/notes/2026-09-29-multi-platform-architecture.md`
  - Speed, and the size budget each page is held to: `PERFORMANCE.md`
  - Build phases and status: `docs/notes/v1-build-sequence-and-current-progress.md`, `docs/notes/working-notes.md`
  - Paywall and billing: `docs/notes/resolved-v1-blockers.md`, `docs/notes/2026-11-08-pricing-v4.md`, `docs/notes/2026-11-14-card-trial-abroad.md`

---

## Company strategy comes first (2026-10-02)

**Read `docs/strategy/company-strategy.md` before this file.** On strategy, who we sell to, pricing, product shape, metrics and priorities, it outranks everything below, including the v1 scope list and the principles. This file governs HOW to build. It is a word-for-word copy of the founder's document: refresh it from the source, never edit it on its own. Strategy changes are agreed at the founder's Monday review, not in a coding session.

**The test a feature has to pass:** it earns a sprint if it moves weekly active paying teams or the second-release rate.

### What the strategy doc changes in this file

1. **Who we sell to.** First: artist managers running more than one artist, small management teams and small labels. Second: independent artists. Sell to the manager, serve the artist, speak to the ecosystem. Nigeria first, priced in naira.
2. **The product has six areas**: Home, Catalogue, Relationships (CRM), Opportunities, UrgAns, Audience. **Removed on 2026-10-17 (founder call):** the old Shows pages, code and tools (their tables and rows are kept, untouched), general song and file uploads (Files takes cover art only), and the standalone press kit page. `NEXT_PUBLIC_FEATURE_PRESS_KITS` stays ON because Pitch this!, the public `/k` pages and UrgAns run on it. Some of this has come back in a new shape (songs you pitch, a show project type), so read the feature's note before you call something gone. There is one song object, a `record_songs` row with its audio in `song_files`: do not add a second song table.
3. **Committed direction, not v2:** sync licensing (in Opportunities), analytics (in Audience), distribution ordered inside the rollout (partner: Therealmusicdistro) and streaming and social data for Audience. Each still has to earn a sprint and starts behind a flag that is off. The rest of the out-of-scope list stands.
4. **Group is a plan** (custom price, for distributors and multi-label groups), and Group teams count as paying teams.
5. **Credits without a plan unlock the AI only** (founder call, 2026-11-10, #1164). A team with no plan is walled, or read-only after a paid lapse, whatever its balance.
6. **The directory**: search is open to every plan, trials included. Unclaimed profiles are allowed, built only from credits already on a released release's public credit link, and removed on request. The app asks people to publish their profile right after their first release plan.
7. **"Interaction app" is internal only** and never goes into copy.

**One definition, so it is not invented twice:** "has this release happened" is `lib/recap-eligibility.ts` (release date passed, or every task done), and WHEN is `releaseLiveAt` in `lib/scoreboard.ts`. Nothing writes a `released` status. Do not add a third definition.

Where the code still disagrees with the strategy doc: `docs/notes/2026-10-02-code-vs-strategy-doc.md`.

### Build order after the credits sprint (2026-10-02, founder)

Five phases, one at a time, each behind its own flag, each reversible, nothing deleting or rewriting user data. A phase does not start until the one before it has passed its checklist and a real team has used it. The code is current reality.

1. **Catalogue** (artist, then releases, then each release's record). One standing EPK per artist; a release snapshots it when it counts as delivered.
2. **Relationships**, built ON the directory. One person, one profile (`person_profiles`; `user_id` is empty until claimed), plus a private per-team layer. Dedupe on email, then phone, then exact name plus role. Never merge on name alone.
3. **Opportunities**: deals, grants, sync, brands, partnerships. Hiring stays in Relationships.
4. **Audience**, only against data sources with access confirmed in writing, starting with numbers a team enters or uploads.
5. **Financials**, a read-only ledger inside Catalogue. No new payment flows.

## What Urganize is

**"Urganize is the operating system for independent music careers."** (founder call, 2026-11-26, #1405). It helps independent artists and managers run their careers as businesses: planning, coordinating and growing a career, not just keeping a task list. Headline: "A music career shouldn't run on a group chat." Short line: "Run your music career like a business."

The canonical strings live in `apps/web/lib/positioning.ts` (and its copy in the marketing site). `apps/web/lib/positioning-guard.test.ts` enforces them and lists retired lines: never bring one back.

**The product thesis:** the music industry runs on chaos: tribal knowledge, scattered group chats, spreadsheets, and one overworked person holding every release together. Urganize is the system of record for the release: where the plan lives, where the work happens, where the team sees status. AI helps where it is genuinely useful; templates carry the domain knowledge.

---

## Architectural principles

Numbered, because code comments cite them by number.

1. **The release is the spine.** A feature about a release attaches to the workspace's release view, not to a page of its own. Some things (projects, shows, artists) sit beside a release instead; adding another of those is a founder call, not a default.
2. **Templates carry domain knowledge; AI is a removable polish layer.** If AI failed tomorrow the product must still work: pick a template, get a plan, edit it, run the release. The assistant falls back to a plain command bar when no model is set up.
3. **Structured data over free text.** A release has a type; a task has a status, an owner, a due date, a dependency. Enumerate these. Do not let people type them as free strings.
4. **Single-tenant mental model, multi-tenant implementation.** Each team works as if alone. The database is shared, isolated by RLS. No per-tenant deployments.
5. **Boring stack.** Use what is already here. No new frameworks, languages or patterns unless they solve a documented problem the existing stack cannot.
6. **Build for the case we have, not the case we might have.** No scale, multi-region, SSO or enterprise work until the problem is real.
7. **Feature flags from day one**, so partial work can go to ourselves first, then a few users, then everyone.
8. **Visible state changes.** People always know what state their release is in, what is blocking it and what is next. No silent operations, no "did it save?" moments.
9. **Schema is changed only through migration files** in `supabase/migrations/`, never in the Supabase dashboard's table editor or with ad-hoc SQL. Write it, commit it, then apply it. **Every new table grants explicitly**, in the same migration as the `create table`: `enable row level security`, its policies, then `grant select, insert, update, delete on public.<table> to authenticated, service_role;` (add `anon` only if logged-out visitors need it), and `grant usage, select on sequence ...` for any serial. A table only the server uses takes no policy and no grant to `authenticated`.

---

## Stack and runtime

- **TypeScript 5** strict, **Next.js 16** App Router, **React 19**. No separate backend: Route Handlers are the API.
- **pnpm 10.6.4** workspaces (ignore npm in old docs), Turborepo 2.3.3, Node 20+ (`.nvmrc`).
- `apps/web` uses Tailwind v3; `apps/homepage` uses Tailwind v4, so shared `packages/ui` styles do not fully carry over.

```
apps/homepage/        # Marketing site
apps/web/             # The product
apps/mobile/          # Expo shell (iOS + Android): a webview on the product
apps/docs/            # Help docs
packages/ui/          # Shared React primitives
packages/config/      # tsconfig, ESLint, Tailwind preset, feature flags
packages/pricing/     # Single source of truth for plans and prices
packages/changelog/   # The version and the public changelog
packages/native-bridge/  # Web <-> Expo shell messages (pure TS)
supabase/migrations/  # SQL migrations for the product
```

Path aliases: `@urganize/web/*`, `@urganize/homepage/*`, `@urganize/ui`, `@urganize/config/*`.

---

## Databases

Two databases that share nothing.

- **`apps/homepage`** → PostgreSQL on Neon, Prisma 6 (`apps/homepage/prisma/`), one model: `User`, the waitlist. `app/api/signup` uses raw `neon()` SQL for cold-start speed.
- **`apps/web`** → PostgreSQL on Supabase, no ORM, `@supabase/supabase-js`. Schema is `supabase/migrations/*.sql`. RLS is on for every table. `updated_at` uses the shared `set_updated_at()` trigger.

---

## Authentication

- **`apps/web`:** Supabase Auth (email and password, Google). Browser client: `apps/web/lib/supabase/client.ts`. Session and profile: the Zustand store in `apps/web/lib/auth-store.ts`, which rebuilds a fallback `Profile` from `auth.user_metadata` when the row is missing or blocked.
- **There is no `middleware.ts`.** Each route protects itself with `getAuthenticatedUser(request)` or a wrapper around it (see API layer).
- The **service-role key** (`createAdminClient`) is only for a request that is already authorized and must bypass RLS.
- **`apps/homepage`** has no auth. Internal dashboards live in the product at `/admin`.
- Roles: `artist | manager | artist-team | artist-manager | team-member | viewer`, plus `curator`, which is outside every team.
- **Release access has one rule**, `lib/release-access.ts` (with `lib/release-access-server.ts`). Never write a local ownership check.
- **Email confirmation is built but off** (production keeps `mailer_autoconfirm = true`). Do not switch auth to PKCE: the confirm link relies on the implicit flow to work on another device. `next` on `/auth/callback` must pass `isSafeNextPath`. Never tell someone that an address already has an account. Never put sign-up metadata (`.Data.*`) in an auth email template: people type it themselves. The templates in `supabase/templates/` are installed through the Management API, not read from the repo. Details: the long version of this file.

---

## API layer

REST-style Route Handlers at `app/api/**/route.ts`. No tRPC, no GraphQL.

**Patterns to follow:**

- **Protected routes that need the admin client** use `requireAuthenticatedAdmin(request)`: auth, payment gate and service-role client in one call. Split it into `requireActiveAuthenticatedUser(request)` then `createAdminClient(auth.supabaseUrl)` ONLY when code must run between the two (params validation, a per-feature paywall), so a 400 still comes before a 500. All of these live in `apps/web/app/api/_shared/auth.ts`; do not make per-domain copies.
- The gate answers **402** with `{ redirect: '/locked', reason }` when the person has no active paid or trial access.
- **Open routes** use `getAuthenticatedUser(request)` directly, because they must work for an unpaid person: auth, trial start, payment verify, payment webhooks, subscription status, admin, account deletion, onboarding, pricing validation.
- Each domain keeps its table names, error helpers and shared logic in its own `_shared.ts`.
- Errors: `NextResponse.json({ error, ... }, { status })`, with the helpers in `apps/web/lib/errors.ts`.
- AI calls go through `apps/web/lib/ai/provider.ts` (retry and timeout built in). No parallel fetch loops per feature.

**Patterns being deprecated in v1 — do not extend:**

- The "schema-missing fallback" (`buildMissingTableResponse`, which returns migration SQL to the user). Do not add it to new routes or rely on it in production. `schema-fallback-guard.test.ts` holds this.

---

## Frontend

- **State:** Zustand for auth, releases, tasks and activity (`apps/web/stores/`, `apps/web/lib/auth-store.ts`), with localStorage caches for speed.
- **Themes:** `data-theme` plus a script that runs before hydration; first visit follows the device; dark is the default without JavaScript. Everything must work in both.
- **Components:** new primitives come from shadcn/ui in `apps/web/components/ui/` (`pnpm dlx shadcn@latest add`, themed with the Urganize tokens; `docs/notes/2026-11-04-shadcn-ui.md`). `packages/ui` stays for pages that already use it.
- **Icons are custom drawn in one set, inspired by shadcn, never stock library icons dropped in (2026-12-25, founder rule).** Import them from `@/components/icons`. Screens that already use library icons change when they are next worked on.
- **Animations are CSS only.** Do not add `framer-motion` back unless a motion truly cannot be done in CSS.
- **The root `layout.tsx` in `apps/web` is a server component**; the client boundary starts at `AppShell`. A page with a title is a thin server `page.tsx` that exports `metadata`, with the real page in a `*PageClient.tsx` beside it. Follow that for new routes.
- **What the root layout imports, every page downloads.** Check `PERFORMANCE.md` before adding a static import there.

---

## External services

- **Storage:** Supabase Storage. No S3 or R2.
- **Email:** Resend, on the FREE plan (100 a day, about 3,000 a month). All of it is in `lib/email/`: templates, a log per send, suppressions and unsubscribe, and a queue for later mail. See `docs/notes/2026-09-30-email-from-the-admin-and-the-onboarding-sequence.md`.
- **Payments:** Bachs, in naira in Nigeria and dollars elsewhere (`lib/bachs.ts`, `lib/bachs-server.ts`, #1718). Only dollar cards can renew on their own. Paystack code remains as a fallback when no Bachs key is set. **`packages/pricing` is the only place a price is written**: a plan declares its monthly price and the longer periods are arithmetic. Webhooks check their signature before anything else.
- **Analytics:** PostHog in the product, Vercel Analytics in both apps, Google Analytics and Formbricks on the marketing site.
- **Support:** the help menu and dialog, and reporting an issue from inside the app (`docs/notes/2026-09-03-report-an-issue-straight-into-linear.md`).

---

## Conventions

**Every task gets a GitHub issue first (2026-10-29, founder decision).** For every substantive task (a feature, a fix, a copy or design change, research, a migration, outreach; not a quick question or a one-line read), before starting: a plain title, a short body (what and why, what done looks like), one `area:` label and a type label (`bug`, `enhancement`, `documentation`, `chore`). Search open issues first and reuse a match. Comment when something notable is found or decided. Every commit names its issue: `Fixes #123` closes it, `#123` links. Write issues as Oyin, with no AI attribution. Old `URG-` numbers in this repo are from an earlier Linear list and still stand for the work filed there.

**Every new feature goes in GitHub issues and Linear, linked to each other (2026-12-25, founder call).** GitHub is the permanent record: open the issue there first, and it carries the full detail. Linear is where the team sees what is planned, who has it and where it stands. The GitHub issue ends with `Linear: URG-N`; the Linear issue links to the GitHub one. Bugs and chores need only GitHub. When a feature goes live, close the GitHub issue and move the Linear one, on proof (the live site, a merged PR), not a guess. If you cannot change Linear without stopping for approval, say in your last message what should change there and carry on. Do not turn on Linear's GitHub Issues sync, and never paste private Linear text (costs, plans not announced, names) here.

**The repo is public.** Never write a key, a customer's details, or a weakness that is not fixed in the repo, an issue or a pull request.

**Every change goes through a reviewed pull request (2026-10-29, #859), and the session merges it itself (founder call, 2026-12-24).** Oyin's yes still comes first for features and designs they did not ask for, prices, payments, sign-in, security fixes, database changes, spending, messages to people, and anything beyond what was agreed. The flow:

1. Issue, branch, commits authored by Oyin (see Commit authorship). One commit per PR: squash on the branch before the review.
2. Push with the normal login, then open the PR as **Urganize Bot**, since GitHub does not let you approve your own: `GH_TOKEN=$(node scripts/bot-token.cjs) gh pr create ...`, body with `Fixes #N`. The bot's key lives at `~/.config/urganize-bot/`, never in the repo; a cloud session without it opens the PR as `luckywenapere`.
3. Review the diff with `/code-review`, fix what it finds, and post the findings on the PR. Open the PR page in the in-app browser when there is one.
4. When `pnpm check` has passed on the latest commit, approve and merge with **rebase** (`gh pr merge <n> --rebase`). Never the green Merge button and never squash: both make the bot the commit author.
5. Put `[deploy]` in that commit's message only when the change should go live.

**Working with nobody watching (2026-12-24, #1748):** a scheduled or overnight run, or any thread told to carry on alone, follows `docs/notes/2026-12-24-unattended-work.md`. Read `docs/SECURITY.md` before touching sign-in, access, payments or anyone's data.

**Content always goes through the hook skill (2026-11-09, #1149, founder call).** Whenever you draft, edit or review content for people to read (LinkedIn or X posts, captions, emails and subject lines, DMs, newsletters, scripts, ads, headlines), load the `writing-hooks` skill first and run the opening through its 5 checks. Product UI copy is out of scope.

**The work log (2026-11-06, #1107).** When Oyin or a teammate says "add this idea", "log today" or "save this", write it in `worklog/` in the format its README sets, and commit. When asked "what ideas do we have about X" or "what did we do on Y", search `worklog/` first and quote what is there. Never store passwords, keys or private customer data in it.

**TypeScript:** strict everywhere, using `packages/config/typescript/base.json`.

**Linting:** `eslint-config-next` core-web-vitals and typescript. A leading `_` marks an unused variable. `react-hooks/set-state-in-effect` and `react-hooks/preserve-manual-memoization` are warnings while the React 19 move finishes.

**Loading skeletons change with the UI, every time (2026-11-15, founder rule, #1297).** Any change to what a screen draws updates its loading skeleton in the same PR: same blocks, same order, same row counts, line heights and spacing. Check the whole skeleton, and compare its height to the live screen in the browser. Skeletons live in `components/loading/` and beside their components; grep `Skeleton` in the files you change.

**Mocks come first and are high quality, every time (2026-11-09, founder rule), but do not wait for a yes (founder call, 2026-12-25).** For work Oyin asked for: make the mock, hold it to this bar, build it, check it, put it live, then show it. Oyin dislikes the current UI, so a mock never just copies it: clearer hierarchy, better spacing, real components, one obvious action per screen, light and dark. Follow the `urganize-mocks` skill: shadcn/ui components and class strings, the app's tokens, custom drawn icons inspired by shadcn, DM Sans like the logo, the real wordmark, the wallpaper and 60% glass cards. Compile Tailwind into the file so it works offline. Start from `docs/mocks/feedback-form/build.js` or `docs/mocks/founder-crm/build.js`, **never from `docs/mocks/song-to-review/` or any mock from before 15 Nov 2026**. Before showing it, run the `design:design-critique` skill, fix what it finds, and say what changed.

**Testing flows locally (2026-10-29, #862):** `pnpm db:local:reset` then `pnpm dev:local` runs the app on http://localhost:3100 against a local Supabase in Docker. Test sign-ups and onboarding there, never on the production database. See `docs/notes/2026-10-29-local-test-environment.md`. Use the `verify` skill before finishing any change to what the product shows or does.

**Tests and the gate (2026-12-16, #1587):** `pnpm check` runs the tests, lint and types for both apps and takes several minutes. One check runs on a machine at a time; a second one waits its turn. The pre-push hook runs it on every push that touches more than docs, and the Vercel build runs the tests again. If it fails, fix the code: never `--no-verify`, and never skip, loosen or delete a test to get green. A guard that pins an exact class string should be rewritten to test the rule it protects. Tests live beside their modules as `lib/*.test.ts`.

**How new logic gets tested here (2026-09-03, TDD as the default habit).** Write the failing test first, and name the exact assertion before the code. Pick the pattern up front:

1. **Pure function, no mocks.** The default: data in, data out, with small fixture builders. See `lib/chappi/workspace-summary.test.ts`.
2. **Flag-dependent.** A module that reads a `NEXT_PUBLIC_*` flag needs `vi.resetModules()`, `vi.stubEnv(...)` and a dynamic `import()` in each case. See `lib/chappi/intent-router.test.ts`.
3. **Full-loop behavior.** When the orchestration is the thing under test, mock only the network and database edges. See `lib/chappi/confirmation-flow.test.ts`.
4. **Structural/registry invariant.** For things that must stay consistent, scan the real source or data, not a fixed list. See `lib/chappi/tool-registry.test.ts`.
5. **Manual pass.** Anything that needs a live model, session or deploy cannot be tested here. Say so; never skip it silently or claim it is covered.

**Naming:** components PascalCase `.tsx`; hooks `use*`; stores `use*Store` in `apps/web/stores/`; route handlers `route.ts` with a per-domain `_shared.ts`; DB columns `snake_case`, TS types for rows `camelCase`.

**Commit authorship (founder call).** Every commit is authored **`Oyin Wenapere <luckydio10@gmail.com>`**, with no assistant trailer or session link. `.claude/settings.json` sets both, through `attribution` and a `SessionStart` hook that writes the repo-local identity; do not remove either. The hook may not have run in a fresh clone, so check `git config --local user.email` before your first commit. Do not rewrite old commits on `main` to tidy their authorship.

---

## State machines: one rule per flow (2026-11-09, #1148)

Read `docs/state-machines.md` before adding a status, a busy flag, or a second "open" slot. In short: the decision of which state comes next lives in ONE pure function in `lib/` with a test; a database status moves with `.eq('status', <from>)` plus `.select('id')`, and zero rows means someone else moved it; prefer one union over several flags; a request that can be superseded carries a token captured at its start; anything holding one account's data registers a sign-out reset.

---

## Known issues (acceptable for v1, address later)

- **Two unconnected databases** (Neon for the waitlist, Supabase for the product).
- **The React 19 move is not finished**: two `react-hooks` lint rules are warnings.
- **Tailwind v3 and v4 side by side.**
- **Possible duplicate artists**: the look-up-or-create flow may always create. Look into it if duplicates show up.
- **A failed subscription read locks the person out** (`getSubscriptionSnapshot` fails closed). If you see lockout reports with no clear cause, start there.
- **`DEPLOYMENT.md` is an old guide.** The section below is the real one.

---

## Hand-crafted release templates

The templates in `apps/web/lib/release-templates/` are the product's own knowledge. They are data, not logic: a typed object with a release type, a length in days, and tasks (role, offset from release day, dependency, task or milestone). Each has a Markdown source beside its TypeScript.

- **Single** `single_v0.3`: signed off by two design partners. The base for any other.
- **EP** `ep_v0.1` and **album** `album_v0.1`: drafts behind `NEXT_PUBLIC_FEATURE_EP_ALBUM_TEMPLATES`, not yet reviewed by a design partner.
- **Music video**: not written, and it has no database enum value.

**UrgAns may write its own tasks (Oyin approved 24 Oct 2026).** Planner v2 (`lib/planner-v2/`) lets the model write the whole plan, with the playbooks as a menu. The fence is code: `validatePlanV2` checks every plan, one retry sends back the errors, code repairs what it can, and anything still failing becomes the playbook quick plan with a visible Retry. See `docs/notes/2026-10-26-planner-v2.md`.

---

## Notes for AI coding assistants

- **When in doubt about scope, ask.** Do not add features to be helpful.
- **Prefer the simplest implementation that works.** Refactor when real use justifies it.
- **Match existing conventions exactly** unless there is a documented reason not to.
- **If a request would break a principle in this file, say so before you start.**
- **When you find a deprecated pattern, do not spread it.** Fix it or work around it.
- **If you find a new blocker, raise it immediately.**
- **Anything Oyin has to READ or COPY goes in the reply, not a Bash command.** Tool output does not reach them. **Migration SQL especially: paste the whole file into a fenced ```sql block in the message**, because Oyin applies migrations by hand in the Supabase dashboard. Same for an env block, a config or a command.

---

## Deploy Configuration (configured by /setup-deploy)

**The site and the app are both https://urganize.co (2026-12-18, #1611, #1615).** urganize.app lapsed and nothing may depend on it. The app's pages have short names at the top (`/home`, `/artistes`, `/drops`, `/push`, `/distro`, `/moves`, `/plug`, `/fans`, `/funds`, `/chappi`, `/team`, `/notes`, `/login`, `/signup`) and live in `apps/web/app/(workspace)/`. Ask `isWorkspacePath` (`lib/workspace-paths.ts`), never `startsWith('/dashboard')`. Old addresses forward. In older notes, read `studio.urganize.co`, `/dashboard`, `/auth` and `go.urganize.co` as history. See `docs/notes/2026-12-18-one-address.md`.

- **Two Vercel projects from this repo**, team `team_PRBf9LB2PuI7XtjXRBaOV7z6`: `urganize` (`prj_4CymLx7edCv8X8NIoy4oapTgfFp5`, builds `apps/web`) owns the domain and passes pages it does not have to `the-urganization` (builds `apps/homepage`).
- **Deploys are opt-in (2026-10-27):** a push to `main` builds only when its commit message contains `[deploy]`, and that build carries everything since the last one. Pull request branches never build. The marketing site also needs a change under `apps/homepage/`, `packages/{pricing,ui,config}` or the lockfile. Batch work in plain commits.
- **Put `[deploy]` on a commit that changes something.** GitHub drops an empty commit in a rebase merge, so nothing deploys.
- **Check Vercel yourself, never ask Oyin (2026-11-03).** With `$VERCEL_TOKEN` (cloud sessions): `GET /v6/deployments?projectId=...&teamId=...&target=production&limit=3` for builds, `GET /v10/projects/{id}/env?teamId=...` for env names, `GET /v1/projects/{id}/env/{envId}?teamId=...` for one value. Reading is fine; changing a production env var needs a yes. Never print a secret; a `NEXT_PUBLIC_*` value is fine to state.

### Custom deploy hooks

- Before merging: `pnpm check`.
- After a deploy: wait for the new build, then `https://urganize.co/`, `/pricing` and `/login` must all answer 200.

### Versioning

- **The version is the top entry in `packages/changelog/src/index.ts`.** Every `package.json` (root and all workspaces) carries the same number, changed together with it. Never write the number in this file.
- **The product only.** Marketing-site changes never earn an entry or a version bump, however visible. Neither does internal work (refactors, tooling, docs).
- **Bumps:** patch for fixes and polish, minor for a new feature, major for a breaking change. Removed numbers stay retired; gaps are fine.
- **Entry fields:** a minor entry has a short plain `title` and one `tag` from `RELEASE_TAGS`; a patch takes a `tag`. Housekeeping a visitor gains nothing from takes `listed: false`.

### Release procedure (how to ship a version)

For a change in `apps/web` that a user would notice:

1. Add an entry at the **top** of `changelog`: `{ version, date, highlights }`, with a date like `"July 13, 2026"`. Batch same-day changes into one entry. **Voice (founder call, 2026-08-24):** a fifth grader understands it; one or two short sentences each, few highlights; say what you can now do, not how it works; say "you", not "users"; no jargon, file names or flag names. Do not copy the tone of older, wordier entries.
2. Set every `package.json` to the new number.
3. After it is live, create the git tag and GitHub Release by hand (`target_commitish` = the full sha, body = the highlights) and comment "Delivered in vX.Y.Z" on each issue it names. PR titles use plain prefixes (`fix:`, `feat:`), with no version in them.
