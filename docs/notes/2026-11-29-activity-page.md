# Each activity opens its own page (2026-11-29, #1446)

_Moved word for word from CLAUDE.md on 2026-12-16 (#1596), to keep that file under its size cap. Text that says "this file", "above" or "below" means CLAUDE.md._

Founder: "make each task open its own page, just like the way Linear is" (mock approved: `docs/mocks/activity-page/mock.html`). It replaces the 2026-07-23 task pop-up. No flag (founder rule: no feature flags), no migration.

- **Route:** `/dashboard/activities/<task id>` (`app/dashboard/activities/[taskId]`). `activities` is in `DASHBOARD_SECTIONS` so it is never read as an artist id, and it lights Home in `lib/shell-nav.ts`.
- **One engine, one slot.** The route only renders a cream card with an empty slot (`stores/useActivityPageStore.ts`). `TaskUIEngine` keeps every bit of state, saving, completing and the completion sheets, and portals `TaskDetailView` into the slot (`ActivityPagePortal`). Do not move that state into the page: every list, the bell, Chappi and search call the same `openTask`.
- **The URL is the source of truth.** `openTask` only navigates; an effect in the engine shows whatever activity the path names (deep links, refresh, Back/Forward). It must NOT set state before navigating: the effect would still see the old URL and clear it.
- **History:** opening from a list pushes and remembers that page (`urganize.activity.return`); opening a prerequisite or stepping (arrows, J/K) REPLACES, so Back is always one press to the list. Close uses `router.back()` only when this tab pushed the page itself, else `resolveActivityReturn` (remembered page, then the rollout, then Home). Never `router.back()` for a pasted link: it could leave the app.
- **Stepper** ("7 / 63") walks the activity's rollout in plan order: date, undated last, then position (`activityStepList`). Hidden outside a rollout.
- **Back to the list:** the row you came from keeps `bg-bg-hover` for 4 s (`lastViewedId`, read in `TaskRow`).
- `TaskDetailView` takes an optional `page` prop: back arrow instead of the X, the stepper and Copy link, J/K, and Escape yields to any open `[aria-modal]` sheet. Without it the component renders exactly as before.
- Quick "New activity" stays a pop-up; after creating, it now lands on the new activity's page.

**Deploy gotcha (2026-12-01):** a deploy needs `[deploy]` in the commit message, and an empty `[deploy]` commit merged with rebase-merge is dropped by GitHub, so nothing deploys (#1470). Put `[deploy]` on a commit that changes something.
