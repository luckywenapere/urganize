# Your path on Home: build plan (2026-12-18, #1614)

Oyin said yes to the mock `docs/mocks/home-with-path/mock.html` on 18 Dec 2026: Home on a phone is the morning brief, then **your path**, then what your team did. The path shows only your activities, going up the screen toward release day. Every step can be done by tapping, typing to the assistant or talking. He said yes to the plan on 22 Dec. Steps 1 to 4 (the rules #1655, the card #1682, the sheets #1687, Home #1695) are merged. Step 5 counts it: `rollout_path_viewed` (once per drop and phase, remembered per person in the browser by `lib/home/rollout-path-viewed.ts` since #1723, so switching drops or reloading does not count again; only with Home on screen, because the pager also mounts Home behind the other tabs), `rollout_path_step_opened` (Continue) and `rollout_path_step_done` with `how` (`tap`, `typed`, `voice`, or `elsewhere` for a teammate or another device; the most recent action wins). `how` is read from in-tab marks in `lib/home/rollout-path-acted.ts`, set by the path's sheets, the chat and the voice call. Traps: nothing is counted until the work, the team (`loadedForUserId` on the identity store) and the browser's saved "Not now" and links have loaded, or loading looks like a step getting done; the store ticks a task before its save returns, so a mark goes before the change, never after; the planner leaves Home, so a plan started from the path is remembered (`markPlanStarted`) and counted on the way back. Other steps done while Home is not mounted are not counted. A message spoken with hold-to-talk in the chat box counts as `typed`, since it reaches the assistant as text. Step 4 puts the card in `HomeTabPane`'s activities slot behind the switch (`lib/home/rollout-path-home.ts` turns Home's drops into the path's inputs; `/api/workspace/identity` now returns `invitedCount`, invites not yet accepted, and a link copied from the invite sheet is remembered per drop in the browser). Decision 1 (work given to nobody on a drop you own is yours) reaches Home's plain list only with the switch on, so the live list does not change before the path does. The sheets add one planner source, `home_path`, and `scheduleRelease` now says when its save built the waiting plan (`planBuilt`), so the date sheet only opens the planner when there is still no plan. The invite sheet was not in the mock: it is the existing email and link invite in the same sheet style.

## What changes, in plain words

- While you have a rollout before its release day, the "Your activities" card on Home becomes your path: one big step with Continue, ticks below, locked steps above, release day at the top.
- A first visit has 4 steps: pick a release day, make the plan, invite one person, do your first activity. After that the path is your activities for this week.
- Continue opens the step on Home (a sheet). The chat box at the bottom can do the same steps by typing or talking.
- After release day, or with no rollout coming, the card goes back to the plain list.
- Nothing new is saved. Every tick comes from what the app already stores.

## The other builds this sits on (read 18 Dec)

This plan does not stand alone. It slots into these, in this order:

| Build | Where it is | What it means for the path |
|---|---|---|
| **Phone in three tabs** (#1621, #1613) | Plan `docs/notes/2026-12-18-phone-three-tabs-plan.md`, branch `claude/wonderful-bardeen-ihrfuh`, not built | Their step 3 builds Home with the plain "Your activities" card. The path replaces that card's insides later, behind its own switch. Their step 2 builds the chat box on every tab; the path needs the mic and Talk in it (see "Asks of the three-tab build"). |
| **What your team did** (#1613) | Their step 4 | Sits under the path. No shared code. |
| **Onboarding** (#854) | Live. `app/onboarding/OnboardingPageClient.tsx` | New project can already set a release date and build the plan (`planAuto`), landing as `rollout_dated`. Then steps 1 and 2 are already ticked when Home opens, because they really are done. A `rollout_nodate` landing starts at step 1. A record in the making gets no path (no release day to walk to). |
| **Screen before the plan wall** (#1609, v1.319.0) and **plan wall v2** (#1612, flag off) | Live / branch `claude/cool-wozniak-fd361q` | Both come before Home for a team that has not paid. The path never shows on the wall. Nothing to change. |
| **Trial sheet on landing** | Live. `lib/onboarding-landing.ts` | It opens over Home 1.5 seconds after "Skip for now". The path opens nothing on its own (sheets only on Continue), so the two never fight. |
| **Getting-started bar on Home** | `lib/home/onboarding.ts`, drawn in `components/home/HomeBlocks.tsx` | Same job as the path's first visit. Not drawn on the three-tab Home, so nothing to hide (see below). |
| **"Your first steps" card on a rollout** | Live. `lib/rollout-first-steps.ts`, `components/workspace/RolloutFirstSteps.tsx` | Stays on the rollout page (a different place). Its steps tick from the same facts, so they agree. |
| **Assistant tools** | Live. `lib/chappi/tool-families/` | `schedule_release` sets the release day and builds the activities. `complete_task` ticks an activity. Both run without asking today (`level: 'auto'`); `schedule_release` will ask first (decision 2). |
| **The computer** | Not changed by the three-tab plan | The path on a computer needs a desktop mock in the glass look first. Not in this plan. |

## Steps, one pull request each

1. **The rules, tested first.** `lib/home/rollout-path.ts`, pure, with `lib/home/rollout-path.test.ts` written before it. It answers:
   - which rollout the path follows: the nearest release day today or later that you are on, or one with no date yet;
   - the 4 first-visit steps and which are done: release day set, plan has activities, a second person on the team or an invite sent, any activity done. The first visit ends for good once any activity is done (review, 22 Dec), so a teammate leaving never brings it back;
   - this week's activities that are yours (given to you, or given to nobody when you own the team), all of them, Monday to Sunday by due date (Oyin, 24 Dec 2026, #1723: until then only those on the drop's short main list, so old late work could fill the list and the path said "Nothing due this week"), with last week's late ones kept when they are on the short main list (the same pick as Home's list) and older late ones left to the plan. An invite not yet sent is one more step at the end of the week;
   - the one current step: the oldest late one, otherwise the earliest due;
   - when the card shows the path and when it goes back to the list (release day passed, or no rollout).
   "Not now" on the invite step is remembered per person in the browser, the way dismissals already are, and the step comes back the next week.
2. **The card and its skeleton, behind a switch.** `components/home/RolloutPathCard.tsx` plus `RolloutPathCardSkeleton` (the skeleton rule), built to fill the three-tab Home's "Your activities" slot. One kill switch, `NEXT_PUBLIC_FEATURE_ROLLOUT_PATH` (off by default, listed in `packages/config/feature-flags.json`). No second opt-in: the path shows only on the three-tab Home, so whoever has `?tabs=three` on (Oyin first) sees it once the switch is on. The depth (steps shrinking up the card) is CSS only, worked out on scroll; with reduced motion the steps stay flat.
3. **The sheets.** Continue opens:
   - Pick a release day: the three Fridays from `releaseDayOptions` in `lib/release-this-song.ts`, plus a month calendar for any day. It saves through the same route the rollout page uses, then hands off to the planner as today.
   - Invite one person: the email and link invite that already exists.
   - An activity: its title, due date and notes, "Mark done" through `TaskCompletionCheckbox` (the same path as every list), and "Open in the plan" for big ones.
   Each sheet has one line: "Or tell your assistant: …", which focuses the chat box.
4. **On Home.** Once the three-tab Home (their step 3) is live, the path replaces the insides of "Your activities" when the rules say so. Both cards share one skeleton height so Home does not jump.
5. **Counting.** Three events: `rollout_path_viewed`, `rollout_path_step_opened`, `rollout_path_step_done` (with `how`: tap, typed or voice when the assistant did it). The yardstick is the 27 Nov count (#1412): of 16 new accounts, none picked a release day and 2 had a plan.

Each step goes live on its own, in order, after `pnpm check` passes and Oyin approves the pull request.

## How the two Home builds fit together (checked 19 Dec against branch `claude/wonderful-bardeen-ihrfuh`)

Both exist; neither replaces the other. The three-tab build owns the Home page and its cards; this build owns what goes inside one of them.

- **One Home page.** The three-tab Home is `/dashboard/home` (`HOME_TAB_HREF`), drawn by `components/shell/swipe/HomeTabPane.tsx`, step 1 in luckywenapere/urganize#1629 (open), with a stand-in card. The path is a component that page puts in its "Your activities" slot. This build does not add a page, a route or a tab.
- **One switch to see it.** Theirs: `phone_tabs: 'three'` in `user_metadata`, set by `?tabs=three`. The path adds only a kill switch, no opt-in of its own.
- **Where it does not show.** Today's two-tab phone (Home and Ask Chappi) and the computer stay as they are. With three tabs off, nobody sees the path.
- **One chat box.** Theirs (`HomeAskBar` on every tab, with the mic and Talk). The path's sheets only point at it.
- **One checklist on screen.** Nothing to hide: the getting-started bar (`components/home/OnboardingBar.tsx`) is drawn only from `app/dashboard/home/HomePageClient.tsx`, which no route renders once their step 1 lands (checked with that session, 19 Dec). Their new Home does not draw it.
- **Shared, so done once.** The morning brief card and "What your team did" are theirs. The rules for "your activities" (`focusMyTasks` in `lib/home-desktop/tasks.ts`) feed both the plain list and the path. **This build owns the change to `focusMyTasks` for decision 1 (given to nobody counts as the owner's), with its test, in step 1;** their list uses it as it is then (agreed 19 Dec).
- **Order of work.** Their steps 1 to 3 first (tabs, box, Home cards with the slot). This build's step 1 (rules) and the "ask before a release day" change can go in at any time, because neither touches Home. Steps 2 and 3 build against their slot; step 4 swaps in once their step 3 is live.
- **Files both touch.** `HomeTabPane.tsx`, `lib/analytics/shared.ts`, `packages/config/feature-flags.json`, the changelog and the version numbers. Whoever merges second rebases on the first. No two pull requests open on the same file at once.
- **Beyond Home.** Asking before a release day changes the assistant everywhere (chat, voice, rollout chats), not only on Home.

## Asks of the three-tab build

Sent to that session; nothing changes in their plan without Oyin.

- The chat box: keep today's mic (hold to talk, `useHoldToTalk`) and Talk (`TalkButton`) from `HomeAskBar`, since Oyin asked for voice on every step. Their mock has only + and send.
- Home's "Your activities" card: a fixed slot the path can fill, with the same outer card, so swapping it in is one component.

## Checks

- Unit tests: every rule in step 1 (which rollout, first-visit ticks, the week, the current step, late, after release day, two rollouts).
- `pnpm verify home` on a phone, light and dark, for each pull request, with seeded teams at: no date, a plan just made, a week in, one late, release day passed.
- Manual: tick a step on Home, then by typing, then by voice, and see the path tick each time.
- Manual pass only (vitest cannot reach it): the voice path end to end, and the trial sheet over a brand new Home.

## Decisions for Oyin

1. ~~**Unassigned activities.**~~ **Decided 18 Dec: activities given to nobody count as yours when you own the team.** Activities given to someone else never show on your path.
2. ~~**Asking first.**~~ **Decided 18 Dec: the assistant asks "Yes, do it?" before it sets or moves a release day, and ticks an activity straight away.** In code: `schedule_release` goes from `level: 'auto'` to `level: 'confirm'` (the gate 15 tools already use, with a confirm builder and a test in the registry pattern); `complete_task` stays `auto`. This is its own small pull request, before step 3.
3. ~~**"Set rollout budget".**~~ **Decided 18 Dec: the sheet saves the amount in that activity's notes, then ticks it.** No new field, no migration.
4. ~~**Two rollouts before release day.**~~ **Decided 19 Dec: the path follows the rollout with the nearest release day, with a small "1 more rollout" switch at the top of the card to see the other.** The switch is remembered per person in the browser; no new field.

## Not in this plan

- The path on a computer (needs a desktop mock first).
- New ways to tick (everything ticks from what is already stored).
- Changes to onboarding, the plan wall or the trial sheet.

## Choosing a drop (24 Dec 2026, #1723, v1.334.0)

Mock `docs/mocks/path-drop-picker/mock.html`, Oyin approved it the same day. "8 more drops" looked like a menu but jumped to the next drop. With two or more drops before release day the card now has a picker under "Your path" (cover, name, release day); it opens `PathDropSheet`, nearest release day first, then drops with no day. With one drop there is no picker, only the name and day.

- `lib/home/rollout-path-drops.ts` (pure, tested): the rows (`dropChoices`), their words (`dropLine`) and the remembered pick. Counts come from `buildRolloutPath` for each drop, so a row always agrees with the path it opens. They are worked out only while the sheet is open.
- The pick is saved per person in the browser (`urganize.home.path-drop.<userId>`) and holds until that drop is out. Nothing clears it: `buildRolloutPath` falls back to the nearest release day when the picked drop is out or gone.
- `RolloutPathCardSkeleton` takes `picker`, so the skeleton is as tall as the card it stands for.
- The pick is read in a layout effect, so coming back to Home does not flash the nearest drop first.
- Checked signed in on the local production build (24 Dec 2026): pick, reload, Escape, phone Back, picked drop out, one drop only, light, dark, 320px. In `next dev` closing any sheet can go back one page too many (React runs effects twice there); the production build does not.
