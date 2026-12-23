# Phone in three tabs: build plan (2026-12-18, #1621, #1613, plan only)

Oyin said yes to the mock `docs/mocks/phone-three-tabs/mock.html` on 18 Dec 2026: three tabs on a phone, Home, Artists, Team. This is the plan. No code is written until he says yes to it.

## What changes, in plain words

- The phone's top tabs go from **Home · Ask Chappi** to **Home · Artists · Team**.
- The assistant leaves the tab row. A chat box sits at the bottom of every tab and opens the full chat.
- Home becomes a "what needs me today" page: the morning brief, your activities to tick, what your team did.
- Artists gets today's artist list (what phone Home shows now).
- Team gets the Team page, plus the team chats and what you delegated.
- The computer is not changed by this plan.

## Where things are today (read on main, 18 Dec)

- Phone tabs: `SWIPE_TABS` in `apps/web/lib/swipe-nav.ts` (Home = `/dashboard`, Ask Chappi = `/dashboard/urgans`), drawn by `components/shell/swipe/SwipeTopBar.tsx` and paged by `SwipePager.tsx`. The rollout chats are a page inside Ask Chappi (`SessionsPane.tsx`), Settings is the page after them.
- Phone Home today is the artist list (`HOME_PATH = '/dashboard'`).
- Team page: `/dashboard/team` (`TEAM_HREF`), reached today from the photo menu.
- Reusable rules: `focusMyTasks`, `selectDelegated` in `lib/home-desktop/tasks.ts` (tested); the morning brief in `lib/chappi/morning-brief.ts` and `ChappiBriefCard.tsx`; the main chat in `swipe/main-thread.ts` and `UrgAnsPane.tsx`.

## Steps, one pull request each

1. **The tab row.** `SWIPE_TABS` becomes Home, Artists, Team. Home gets its own address (`/dashboard/home`, which redirects today); Artists keeps `/dashboard`; Team is `/dashboard/team`. Update `swipeLitTab`, `swipeUnderline` and their tests. The rollout chats page moves out of the swipe row (step 2 opens it). Settings stays the last page, from your photo.
2. **The chat box on every tab.** One pinned box at the bottom of the swipe frame ("Ask your assistant"). Tapping it opens the main chat as a sheet (`SwipeSheet`), with the brief and history. A "Rollout chats" row at the top of that sheet keeps the per-rollout chats reachable. Lists get bottom padding so the box never covers the last row.
3. **Home.** Three cards, each with its own skeleton (the skeleton rule):
   - Morning brief: today's brief, shortened to two lines, "Read the brief" opens the chat sheet. If there is no brief today, a plain greeting.
   - Your activities: `focusMyTasks`, top 3 for today, ticked through `TaskCompletionCheckbox` (same path as every list). The path from #1614 takes this card's place while a rollout is before its release day (decided 18 Dec).
   - What your team did: the #1613 feed, one line per event.
4. **What your team did, the data.** A pure builder in `lib/home/team-feed.ts` (tested first) that takes task activity, comments, how-it-went reviews, pitches marked added and release dates, groups one person's ticks on one rollout per day into one line, and keeps only rollouts the viewer can open. A small change to the task update log adds the new status to its metadata, so "finished" is exact. No new table, no migration.
5. **Artists tab.** Today's phone artist list, with Next drop on top and "Plan a rollout" as the one main button.
6. **Team tab.** The Team page on a phone, plus a "Team chats" card (the rollout and project team chats, newest first, unread count) and a "You delegated" card (`selectDelegated`, top 3).

Each step goes live on its own, in order, after `pnpm check` passes and Oyin approves the pull request.

## Checks

- Unit tests: tab row rules, team feed builder, Home card picks.
- `pnpm verify` screenshots of all three tabs on a phone, light and dark, before each pull request.
- Manual: swipe between the three tabs, open the chat box from each, tick an activity on Home.

## Decisions for Oyin

1. ~~The assistant: only the box, or also a tab?~~ **Decided 18 Dec: only the box at the bottom of every tab. No assistant tab on a phone.**
2. ~~A switch to turn it off?~~ **Decided 18 Dec: one switch, on for Oyin first, then everyone.** Build it the way the swipe menu was rolled out (`lib/swipe-nav.ts`): a build flag `NEXT_PUBLIC_FEATURE_PHONE_THREE_TABS` as the kill switch (listed in `packages/config/feature-flags.json`), plus a per-account setting in `user_metadata` that a `?tabs=three` link turns on. Oyin opens that link first; when he is happy, the default flips to on for everyone.
3. ~~Home with the path (#1614)?~~ **Decided 18 Dec: Home's order is the morning brief, then the path while a rollout is before its release day, then What your team did. After release day, or with no rollout coming, Your activities comes back in the path's place.** Build Home with Your activities first; the path slots into that card when its own plan is approved.

## Progress

- **Step 1 built (18 Dec 2026, v1.321.1 after the short-address move).** `swipeTabsFor`, `swipePagesFor`, `fingerReach` and `resolvePhoneTabs` in `lib/swipe-nav.ts` take a layout ('two' default, so nothing changes for anyone else); tests in `lib/phone-tabs.test.ts`. `?tabs=three` on any app page writes `user_metadata.phone_tabs` ('three'), `?tabs=two` turns it back; cached with the swipe switch in `urganize.swipe-nav.v1`. Kill switch `NEXT_PUBLIC_FEATURE_PHONE_THREE_TABS=false`. The pager remounts per layout (`key={layout}`). The Home tab is a plain card until step 3. After pages moved to short addresses (v1.321.0), the three-tab Home tab is `/home`, Artists is `/artistes` (the list's second address) and Team is `/team`; a rollout still opens over `/home?release=` and lights Artists. In the two-tab row `/home` is still the artist list. Links elsewhere in the app that point at `/home` for the artist list land on the Home tab for a three-tab account. The assistant page is reached only by the box; a finger never swipes from Team into it.
- **Step 2 built (20 Dec 2026, v1.321.2).** Not a bottom sheet: the assistant is already a page of the pager, so tapping the box on a tab glides there (`chatBoxOpensAssistant`), and the top bar shows the mock's header instead of the tabs (`assistantHeaderFor`: a close arrow and "Assistant"; on the rollout chats, a back arrow and "Rollout chats"). Close goes to the tab you came from (`chatCloseTarget`, `lastTab` in the swipe store). The box says "Ask your assistant" on the tabs and carries the "something needs you" dot (`HomeAskBar` `alert`). The rollout chats button in the assistant says "Rollout chats". Lists already clear the box (`.swipe-page` padding). Verify flows `three-tabs`, `three-tabs-team`, `three-tabs-chat` added; not run yet (the container could not pull the local database images).
- **Step 3 built (20 Dec 2026, v1.323.1).** `components/shell/swipe/HomeTabPane.tsx`: the brief card (today's brief from the newest page of the one chat, `loadEarlierPage(null)`, read without opening the chat; two lines; "Read the brief" opens the assistant) or a greeting ("Your brief comes at 8am."), then Your activities (`MyTasksCard` with `title`, `focusMyTasks` then `selectMyTasks`, cut to three by `phoneActivities`). Rules in `lib/home/phone-home.ts`, tested. Each card has its own skeleton; the activities slot is `data-home-slot="activities"` for the path (#1614). What your team did waits for step 4 (its data).
- **Step 4 built (22 Dec 2026, v1.324.2).** `lib/home/team-feed.ts` (pure, tested): finished and commented events plus release days into Today and Yesterday lines, Lagos days, your own work left out, only rollouts in the viewer's release list. `GET /api/home/team-feed` reads only tasks from `getTasksForUser` (same access as every task list): `task_activity` rows whose `metadata.status` is `done` (the update route writes it since this step, `finishedStatusOf`) and `task_comments`. No new table. `TeamFeedCard` on the Home tab, with its skeleton. Not yet: how-it-went reviews and pitches marked added (plan named them); and finishes from before this change have no status in their log row, so the feed starts filling from the deploy.
- **Step 5 built (22 Dec 2026, v1.324.5).** With three tabs the phone Artists list draws no ask card (`artistsTabAsksFirst`, tested: the box at the bottom does that job), opens on the Next drop card, keeps Out now and the next show, labels the list "Artists" with its count, and ends with one full-width "Plan a drop" button (`openPlanChoice`, analytics `rollout_offer_plan` from `artists_tab`). The skeleton follows: a next-drop block, the label, three rows, the button. The mock's title and "Add artist" button were left out: the founder removed that row on 30 Oct 2026 and artists are added from Settings. Two tabs unchanged.
- **Step 6 built (22 Dec 2026, v1.326.3).** Under the Team page on the phone Team tab (`TeamTabCards`): "Team chats", the drop chats people talked in, newest first, three at most, with the new count, opening in the team chat panel (`teamTabChats`, tested; a chat nobody wrote in is left out); and "You delegated", the desktop `DelegatedCard` cut to three rows (`teamTabDelegated`, tested). Project chats are not listed yet: projects load per artist, not into one store. Both cards have skeletons or keep the card's own empty line.
- **All six steps live (22 Dec 2026, v1.326.3).** Deployed on Oyin's word. Still only for accounts that turn three tabs on with `?tabs=three` (`?tabs=two` turns it off); `NEXT_PUBLIC_FEATURE_PHONE_THREE_TABS=false` turns it off for everyone.
- **On for everyone (22 Dec 2026, v1.328.0, Oyin).** `resolvePhoneTabs` now answers three unless the account set `phone_tabs: 'two'` (`?tabs=two`); the store starts on three. `NEXT_PUBLIC_FEATURE_PHONE_THREE_TABS=false` still turns it off for everyone.
- **Project chats in Team chats (22 Dec 2026, v1.328.2, Oyin).** `GET /api/home/open-projects` lists open projects (Idea or Making) with `listRecordsInMaking`, the same scope as the assistant's project tools; `teamTabRooms` (tested) joins them to the drop chats, and `teamTabChats` orders both kinds by newest talk.
- **Project chats live (22 Dec 2026, v1.328.2).** Deployed on Oyin's word.
- **Reviews and playlist adds in What your team did (22 Dec 2026, v1.328.3, Oyin).** `task_outcomes` (how it went, on visible tasks, by `updated_at`) and `playlist_pitches` with status `added` on drops from the same release read as Home (`responded_at`, else `updated_at`; the actor is who sent the pitch). One line each, not grouped. Both features sit behind flags that default off (`NEXT_PUBLIC_FEATURE_TASK_OUTCOMES`, pitching), so these lines only show where those are on.
- **Reviews and playlist adds live (23 Dec 2026, v1.328.3).** Deployed on Oyin's word.
- **Path card on for everyone (23 Dec 2026, v1.330.0).** Oyin asked for it; `NEXT_PUBLIC_FEATURE_ROLLOUT_PATH` is now on unless set to 'false'. Shows on the three-tab phone Home while a drop is before release day. Counting (path step 5) was not in yet.
