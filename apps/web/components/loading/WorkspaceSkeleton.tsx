'use client';

import { useSearchParams } from 'next/navigation';
import { createPortal } from 'react-dom';
import { usePageBarCrumbSlot, usePageBarEndSlot } from '@/components/shell/PageBar';
import { SkeletonBlock } from './SkeletonBlock';
import { PitchDeskSkeleton, PitchPhoneSkeleton } from './PitchDeskSkeleton';
import { ACTIVITY_GRID_CLASS } from '@/lib/activity-columns';
import { useKnownReleaseCount } from './known-counts';
import {
  resolvePanelBody,
  type ReleaseMainView,
  type SceneName,
} from '@/lib/scene-cache';

// Same URL param useReleaseScope reads (`?release=`). Knowing this at
// skeleton-render time (before release data has loaded) lets the skeleton
// reserve the FOCUSED shape instead of always assuming the at-rest grid — the
// two are visually very different, and landing on a scoped URL (a release deep
// link, a notification click, a refresh) is a common path.
const SCOPE_PARAM = 'release';

/** What `resolvePanelBody` answers: a scene, or one of the two main views. */
type PanelBody = SceneName | ReleaseMainView;

// (The feature switches that reserved the phone's Rollout menu pill at the
// base of the panel went with the pill, Oct 18, 2026.)

// Two pills used to be reserved at the end of the old desktop header row, and
// BOTH were removed on 2026-09-07 (founder calls): the status update first, then
// the release recap. Both features live in the UrgAns conversation now — you ask
// for them and it answers, the recap by putting the poster inline — so neither
// has a placeholder, and neither NEXT_PUBLIC_FEATURE_STATUS_UPDATE nor
// NEXT_PUBLIC_FEATURE_RELEASE_RECAP is read here at all.

/**
 * Workspace loading state, rendered inline by `WorkspaceView` (and the
 * legacy dashboard) while auth/the first command-center fetch are in
 * flight — see the callers for why this isn't a route-segment `loading.tsx`
 * fallback file (none exists for `/home`; the skeleton swap happens
 * inside the client component itself so SSR and hydration share one JSX
 * pass with no remount).
 *
 * Mirrors the CURRENT workspace shape, not a generic placeholder (re-synced
 * 2026-08-06, URG-228, against the state after URG-224/225/226):
 *  - the at-rest release grid: mobile 2-up (`ReleasesColumn`, plus its
 *    `sm:hidden` full-width "New rollout" button), desktop centered auto-fit
 *    up to 4-up capped at 1008px (`WorkspaceDesktopGrid`) — each card slot
 *    shaped like `WorkspaceReleaseCard`'s tile variant (square art + meta
 *    block, including the Motion label row above the progress bar)
 *  - the FOCUSED shape when `?release=` is present: mobile back-header +
 *    task list (`WorkspaceView`'s mobile branch), desktop the
 *    viewport-locked single-column frame (`WorkspaceDesktopFocused`), with the
 *    rollout menu's placeholder drawn into the right-hand column by
 *    `RolloutMenuSkeletonPortal` (2026-09-30: the rails and the row of scene
 *    pills are gone, the menu is a card above the UrgAns chat) — the page never
 *    scrolls there, so this skeleton reserves the same
 *    `h-[calc(100dvh-9.25rem-1px)]` height instead of a shorter unbounded stack
 *  - the tasks panel's phone dock — the search and menu buttons at the panel's
 *    base, below lg — and its bucket-list body (`TasksPanel`)
 *
 * Large content regions (art squares, the task list area) stay static dim
 * boxes rather than shimmering — same convention as `ReleaseDetailSkeleton`
 * / `SettingsPageSkeleton`, where only short text-line placeholders animate.
 * Shimmer respects `prefers-reduced-motion` via the global rule in
 * `globals.css`.
 */
export function WorkspaceSkeleton() {
  const searchParams = useSearchParams();
  // ONE read, threaded to every consumer below: the body decision and the
  // "is a New activity button coming" decision have to be the same value or the
  // skeleton contradicts itself — which is what it did until 2026-09-08, hiding
  // the rails for a scene and then reserving a timeline body underneath. (The
  // rails are gone since 2026-09-30, but the rule stands: read the param once.)
  const panelBody = resolvePanelBody(searchParams.get('scene'));
  const knownCount = useKnownReleaseCount();
  // `?release=` is the normal signal, but a single-release workspace scopes
  // itself in an effect, so the URL is still bare while WorkspaceView holds
  // this skeleton up waiting for that (see its loading gate). Reading the
  // last-known count keeps the skeleton on the focused shape through that
  // gap instead of flashing a catalog it is about to replace. Hydrates in an
  // effect, so SSR renders the catalog shape and the swap lands with the
  // count — same tradeoff every other count-aware skeleton here makes.
  const isFocused = Boolean(searchParams.get(SCOPE_PARAM)) || knownCount === 1;
  return <WorkspaceSkeletonBody panelBody={panelBody} isFocused={isFocused} knownCount={knownCount} />;
}

/**
 * The skeleton itself, with no URL read, so the dashboard's route fallback can
 * draw the rollout shape in the server's first frame (#1550), where
 * useSearchParams is not allowed. WorkspaceSkeleton feeds it the same values
 * from the URL once the app is running, so the two frames are identical.
 */
export function WorkspaceSkeletonBody({
  panelBody,
  isFocused,
  knownCount = 0,
  pageBar = true,
}: {
  panelBody: PanelBody;
  isFocused: boolean;
  knownCount?: number;
  /** Fill the shell's page bar slots too. Off in the route fallback, which is
   *  in the HTML even when it is hidden, so it must never reach outside itself. */
  pageBar?: boolean;
}) {
  return (
    <div
      className="flex min-h-full flex-col text-content-primary lg:block"
      aria-hidden="true"
    >
      {/* lg:pt-0 (URG-224 + URG-226), lg:px-0 (URG-231), the focused-only
          pb-0 and the below-lg flex/min-h chain (2026-08-14, the mobile pill
          dock — see WorkspaceView's comment above its own <main>) all mirror
          WorkspaceView's wrapper exactly. These class strings must stay
          byte-identical to WorkspaceView's or the skeleton shifts when data
          resolves. */}
      <div
        className={`flex min-h-0 min-w-0 flex-1 flex-col sm:px-6 lg:block lg:px-0 ${isFocused ? 'pb-0 lg:pb-0' : 'pb-6 sm:pb-24'}`}
      >
          {isFocused ? (
            <>
              <section className="flex min-h-0 flex-1 flex-col lg:hidden">
                <MobileFocusedSkeleton panelBody={panelBody} />
              </section>
              <section className="hidden lg:block">
                <DesktopFocusedSkeleton panelBody={panelBody} pageBar={pageBar} />
              </section>
            </>
          ) : (
            <CatalogueSkeleton count={Math.max(3, Math.min(knownCount, 6))} />
          )}
      </div>
    </div>
  );
}

/** The Rollouts list's shape (tab jump fix, Oct 18, 2026): the same 20px
 * spacer CatalogueView draws, then one bordered card of rows, and no title or
 * filter chips, because the bare list shows neither. Rows on a phone are
 * cards (cover, title, status and date, progress); from md up they are a
 * table, as CatalogueView draws them. */
function CatalogueSkeleton({ count }: { count: number }) {
  return (
    <div>
      <div className="pt-5 sm:pt-6" />
      <div className="overflow-hidden rounded-2xl border border-stroke-default bg-bg-surface">
        <ul className="divide-y divide-stroke-subtle">
          {Array.from({ length: count }).map((_, index) => (
            <li key={`catalogue-row-${index}`} className="grid gap-3 px-4 py-4 sm:px-5 md:flex md:items-center md:gap-4">
              <span className="flex min-w-0 items-center gap-3.5 md:flex-1">
                <SkeletonBlock className="h-14 w-14 shrink-0 rounded-lg" />
                <span className="min-w-0 flex-1 space-y-1.5">
                  <SkeletonBlock className="h-4 w-32" />
                  <SkeletonBlock className="h-3.5 w-20" />
                </span>
              </span>
              <span className="flex items-center justify-between gap-3 md:hidden">
                <SkeletonBlock className="h-6 w-16 rounded-full" />
                <SkeletonBlock className="h-3.5 w-20" />
              </span>
              <SkeletonBlock className="h-1.5 w-[120px] rounded-full" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Which body is coming, as an outline. The timeline paints a legend strip and
 * then week groups, nothing like the bucket cards, so reserving the wrong one
 * is a guaranteed shift on first data. */
function PanelBodySkeleton({ panelBody }: { panelBody: PanelBody }) {
  // Read the REAL `?scene=` param, not just the main view: the two
  // disagreeing is what made every scene URL reserve a timeline (or
  // bucket) body and then paint a scene over it. A scene gets a neutral
  // block: its own section owns the internal skeleton, so guessing its
  // shape here would just be a second wrong answer.
  if (panelBody === 'timeline') return <TimelineBodySkeleton />;
  if (panelBody === 'activities') return <BucketBodySkeleton />;
  // Distribute on a computer is a two-column page that also holds the
  // Cover art and Details editors (#1210), so those three reserve it.
  // Release details on a computer is its own page (#1230): three
  // cards of fields left, the count and the credits right.
  if (panelBody === 'metadata') {
    return (
      <>
        <div className="lg:hidden">
          <SceneBodySkeleton />
        </div>
        <DetailsDeskBodySkeleton />
      </>
    );
  }
  // The brief on a computer is a four-column board (#1230).
  if (panelBody === 'brief') {
    return (
      <>
        <div className="lg:hidden">
          <SceneBodySkeleton />
        </div>
        <BriefDeskBodySkeleton />
      </>
    );
  }
  if (panelBody === 'distribute' || panelBody === 'coverart') {
    return (
      <>
        <div className="lg:hidden">
          <SceneBodySkeleton />
        </div>
        <DistributeDeskBodySkeleton />
      </>
    );
  }
  // Pitch this! on a computer is two columns (#1215).
  if (panelBody === 'pitch') {
    return (
      <>
        <PitchPhoneSkeleton className="lg:hidden" />
        <PitchDeskBodySkeleton />
      </>
    );
  }
  return <SceneBodySkeleton />;
}

/**
 * A scene while its code downloads (#1675): the same outline the page skeleton
 * draws for it, so the two frames match. WorkspaceView used to draw one bar and
 * two grey slabs here for every scene. Reads the same `?scene=` param.
 */
export function SceneLoadingSkeleton() {
  const searchParams = useSearchParams();
  return (
    <div className="space-y-3" role="status" aria-label="Loading">
      <PanelBodySkeleton panelBody={resolvePanelBody(searchParams.get('scene'))} />
    </div>
  );
}

/** The activity list's placeholders. Structurally mirrors TasksPanel's real
 * `<aside>` (flex column, a flex-1 scrolling body, then the sticky mobile pill
 * dock) so it can stretch to fill the locked focused column on desktop, or sit
 * inert in mobile's plain document flow — same "flex-1 is inert without a flex
 * parent" property the real component documents.
 *
 * It carried a right-aligned header row of placeholder pills at lg+ and a
 * footer row of two more until 2026-09-30, when those became the rollout menu in
 * the right-hand column (see RolloutMenuSkeleton). Nothing here reserves them
 * any more: the real panel stopped rendering them, and a placeholder for a row
 * that no longer exists would push the list down and then snap it back up when
 * the real one arrived. */
function TasksPanelSkeleton({ panelBody }: { panelBody: PanelBody }) {
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-3 pb-4 lg:overflow-hidden">
        <PanelBodySkeleton panelBody={panelBody} />
      </div>
      {/* The mobile top-tabs strip reserved here (Content / Metadata / Pitch,
          plus Timeline once that flag landed) went away with the real row on
          2026-08-31 — founder call, everything moved into the release menu at
          the base of the panel. Nothing replaces its footprint: the panel's
          body simply starts higher on a phone now. */}
      {/* Mobile base dock (below `lg`) — the two icon-button placeholders for
          the search and menu controls. The row used to also reserve New
          activity and Pitch as permanent standalone pills; both went in
          2026-08-17 (Pitch to the top tabs, then — with those gone — into the
          menu; New activity retired outright, superseded by MobileNavBar's
          center "+", which this skeleton has no reason to reserve for since it
          isn't part of this panel). No border or background of its own
          (2026-08-17 correction: the row used to carry both, which read as a
          boxed rectangle sitting under the pills).

          The two controls are reserved on DIFFERENT rules as of 2026-08-31,
          when they stopped opening the same panel (see TasksPanel's base-dock
          block):

          - SEARCH is unconditional. It renders whenever the release has any
            activity, and a playbook release has 64-113 of them, so "always"
            is a far better guess than any flag combination — the skeleton has
            no task data to check. A genuinely activity-less release (the
            planner's plan-first flow) briefly reserves one 32px circle that
            never arrives, the same magnitude of imprecision Recap already
            accepts below.
          - THE MENU keeps a flag-known check, but it now spans every release
            surface rather than the six that were folded away — Timeline,
            Content, Pitch and Metadata joined the list the day the top tabs
            were removed, so leaving them out of this condition would have
            un-reserved the trigger in exactly the flag combination production
            runs (calendar + metadata on, the asset flags off). Notes joined
            2026-09-08 with the "Note this" entry. Recap stays excluded:
            whether it renders depends on release/task data this skeleton
            doesn't have yet. */}
      {/* (No dock placeholder below lg since the rollout declutter, Oct 18,
          2026: the floating Rollout menu pill went to the header's menu icon,
          so there is nothing at the base of the panel to reserve.) */}
    </div>
  );
}

/**
 * Mobile focused shape (< lg): the drill-down back header (back button,
 * artist eyebrow + title — see `WorkspaceView`'s mobile branch; deleting a
 * release moved to Settings-only, URG-163, so there's no second button here
 * anymore) above the tasks panel. No release rail on mobile; it's a single
 * column, matching the real drill-down.
 */
function MobileFocusedSkeleton({ panelBody }: { panelBody: PanelBody }) {
  return (
    // `flex min-h-0 flex-1 flex-col` carries the height chain the real mobile
    // branch has (its back header / Motion strip / TasksPanel are direct flex
    // children of the section) so the panel skeleton's pill dock reserves the
    // viewport floor, exactly where the real one lands.
    <div className="flex min-h-0 flex-1 flex-col">
      {/* The slim phone header (Oct 31, 2026), flush under the top bar since
          #1480: one 44px line with the back chevron, the title and its count,
          the menu icon; then the 34px release line with the List / Timeline
          switch and its 13px gap, as RolloutPhoneHeader draws them. */}
      <div className="flex h-11 items-center gap-1">
        <SkeletonBlock className="h-6 w-6 shrink-0" />
        <div className="flex min-w-0 flex-1 items-center gap-2 pl-2">
          <SkeletonBlock className="h-6 w-40" />
          {/* "12/40" or "All done" in 13px DM Sans (#1552). */}
          <SkeletonBlock className="h-3.5 w-10" />
        </div>
        {/* Team chat (#1504), then the menu. */}
        <SkeletonBlock className="mr-3 h-5 w-5 shrink-0" />
        <SkeletonBlock className="h-5 w-5 shrink-0" />
      </div>
      <div className="mb-[13px] flex h-[34px] items-center justify-between gap-3">
        <SkeletonBlock className="h-3.5 w-44" />
        <SkeletonBlock className="h-9 w-20 rounded-xl" />
      </div>
      <TasksPanelSkeleton panelBody={panelBody} />
    </div>
  );
}

/**
 * Desktop focused shape (≥ lg): mirrors `WorkspaceDesktopFocused` exactly,
 * including its VIEWPORT LOCK (2026-07-23 founder call — the page never
 * scrolls in focused mode; a long list scrolls inside its own column). Same
 * fixed `h-[calc(100dvh-9.25rem-1px)]` frame, so the page doesn't suddenly
 * start or stop scrolling when content replaces the skeleton.
 *
 * It was a three-column grid with two rails of other-release placeholders until
 * 2026-09-30 and is one centre column now, like the real one: the rails went
 * with the row of scene pills, and the menu that replaced the pills is a card in
 * the right-hand column that RolloutMenuSkeletonPortal fills.
 *
 * Its top is the real page's two lines since Nov 10, 2026 (#1179): the page
 * bar line, then the tab row with the plan's tools at its right end.
 */
function DesktopFocusedSkeleton({ panelBody, pageBar = true }: { panelBody: PanelBody; pageBar?: boolean }) {
  // The New activity button is only there while the main view is showing, the
  // real component's own rule. A named scene has taken the panel otherwise.
  const showNewActivity = panelBody === 'timeline' || panelBody === 'activities';
  // The two lines of the real top (#1179, Nov 10, 2026). Line one lives in the
  // shell's page bar, so its placeholders portal into the same two slots the
  // real crumb and actions do; until this they were drawn in the page as a
  // back button and a progress strip the real page stopped having in October.
  const crumbSlot = usePageBarCrumbSlot(pageBar);
  const endSlot = usePageBarEndSlot(pageBar);
  return (
    <div className="flex h-[calc(100dvh-9.25rem-1px)] min-h-[24rem] flex-col gap-4">
      {/* Line one: Home > the rollout's name, the artist and the status on the
          left; the count, Team chat and New activity on the right (#1552:
          the Brief moved behind the three dots). Widths round
          DOWN from the real ones, because a placeholder wider than what
          replaces it shifts its neighbours when the label arrives. */}
      {crumbSlot
        ? createPortal(
            <div className="flex min-w-0 items-center gap-[13px]" aria-hidden="true">
              <SkeletonBlock className="h-3.5 w-10 shrink-0" />
              <SkeletonBlock className="h-4 w-40 shrink-0" />
              <SkeletonBlock className="h-3.5 w-24 shrink-0" />
              <SkeletonBlock className="h-[21px] w-20 shrink-0 rounded-full" />
            </div>,
            crumbSlot
          )
        : null}
      {endSlot
        ? createPortal(
            <div className="flex shrink-0 items-center gap-[13px]" aria-hidden="true">
              <SkeletonBlock className="h-3.5 w-20 shrink-0" />
              <SkeletonBlock className="h-[34px] w-28 shrink-0 rounded-full" />
              {showNewActivity ? <SkeletonBlock className="h-[34px] w-28 shrink-0 rounded-full" /> : null}
            </div>,
            endSlot
          )
        : null}

      {/* Line two: the tabs on the left, the plan's tools on the right while
          the plan is what is coming, and the three dots last. Same bleed,
          padding as the real sticky row in WorkspaceDesktopFocused, and like
          it no fill and no line at rest (#1337). */}
      <div className="-mx-8 flex shrink-0 items-center gap-[13px] px-8 pb-2">
        <div className="flex min-w-0 flex-1 items-center gap-1">
          {/* Four tabs: Plan, Distribute, Fan page, Pitch (#1552, #1730). */}
          <SkeletonBlock className="h-10 w-[72px] shrink-0 rounded-lg" />
          <SkeletonBlock className="h-10 w-28 shrink-0 rounded-lg" />
          <SkeletonBlock className="h-10 w-[104px] shrink-0 rounded-lg" />
          <SkeletonBlock className="h-10 w-20 shrink-0 rounded-lg" />
        </div>
        {showNewActivity ? (
          <div className="flex shrink-0 items-center gap-2">
            <SkeletonBlock className="h-[30px] w-[62px] shrink-0 rounded-lg" />
            <SkeletonBlock className="h-[34px] w-[34px] shrink-0 rounded-lg" />
            {/* No Hide done block: that button is gone (#1552). */}
            <SkeletonBlock className="h-[34px] w-14 shrink-0 rounded-full" />
          </div>
        ) : null}
        <SkeletonBlock className="h-10 w-10 shrink-0 rounded-lg" />
      </div>

      {/* Centre column — a plain flex-column frame, same as the real
          WorkspaceDesktopFocused: TasksPanelSkeleton's own flex-1 stretches to
          fill the remaining height, and `overflow-hidden` holds the viewport
          lock. No banner slot — the one-time NewReleaseGuide never shows during
          an initial load. */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <TasksPanelSkeleton panelBody={panelBody} />
      </div>
    </div>
  );
}


/** Collapsed bucket-header rows — every real bucket starts closed (founder
 * call, 2026-06-11 default), so this is what the panel actually shows on first
 * paint, not an arbitrary placeholder. THREE (2026-08-15): empty groups don't
 * render, so the count depends on data. Three is the typical occupied-group
 * count for a release in flight, and under-reserving grows the list downward
 * rather than shifting anything already placed. */
function BucketBodySkeleton() {
  return (
    <>
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={`bucket-${index}`}
            className="overflow-hidden rounded-xl border border-stroke-default bg-bg-surface"
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <SkeletonBlock className="h-3.5 w-24 shrink-0" />
              {/* Started-share bar placeholder — mirrors the real header's
                  flex-1 Motion-pattern bar (TasksPanel, 2026-08-14). On a
                  computer it is the short bar at the right (#1203). */}
              <SkeletonBlock className="h-1.5 min-w-0 flex-1 rounded-full lg:ml-auto lg:w-[120px] lg:flex-none" />
              <SkeletonBlock className="hidden h-3.5 w-16 shrink-0 lg:block" />
              <SkeletonBlock className="h-4 w-4 shrink-0 rounded-sm" />
            </div>
            {/* The rows in their columns, computer only (#1203): the heading
                row, then two rows on the same grid as TaskRow's. Phones keep
                the closed header alone, as before. */}
            <div className="hidden lg:block">
              {Array.from({ length: 3 }).map((_, row) => (
                <div
                  key={`bucket-${index}-row-${row}`}
                  className={`items-center border-l-4 border-t border-stroke-subtle border-l-transparent px-4 ${row === 0 ? 'py-2' : 'py-3'} ${ACTIVITY_GRID_CLASS}`}
                >
                  <SkeletonBlock className={row === 0 ? 'h-3 w-0' : 'h-5 w-5 rounded-full'} />
                  <SkeletonBlock className={row === 0 ? 'h-3 w-14' : 'h-4 w-56'} />
                  <SkeletonBlock className={`hidden xl:block ${row === 0 ? 'h-3 w-8' : 'h-4 w-28'}`} />
                  <SkeletonBlock className={row === 0 ? 'h-3 w-8' : 'h-4 w-24'} />
                  <SkeletonBlock className={`ml-auto ${row === 0 ? 'h-3 w-8' : 'h-4 w-12'}`} />
                </div>
              ))}
            </div>
          </div>
        ))}
    </>
  );
}

/** The timeline's first paint: a legend strip, then week groups.
 *
 * Deliberately shaped after the NARROW week list rather than the wide grid.
 * The grid needs a measured axis to mean anything, and a fake one would be a
 * bigger lie than a slightly short list — and under-reserving grows downward,
 * which is the direction this file already prefers. Phases render EXPANDED as
 * of 2026-09-06, so this reserves real rows rather than collapsed headers. */
/** A scene is coming, and which one is not this file's business — every scene
 * section renders its own internal skeleton the moment it mounts. Reserving the
 * header block and one body slab keeps the column from collapsing to nothing
 * and then jumping, without pretending to know the shape. */
function SceneBodySkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <SkeletonBlock className="h-6 w-40 rounded-md" />
      <SkeletonBlock className="h-4 w-64 rounded-md" />
      <SkeletonBlock className="h-64 w-full rounded-xl" />
    </div>
  );
}

/** The desktop Distribute page: heading and checklist left, the send card and
 *  the allowance right. Mirrors DistributeDeskSkeleton in TrmDesk.tsx. */
function DistributeDeskBodySkeleton() {
  return (
    <div className="mx-auto mt-6 hidden w-full max-w-[1120px] grid-cols-[minmax(0,1fr)_340px] items-start gap-6 lg:grid xl:grid-cols-[minmax(0,1fr)_380px]" aria-hidden="true">
      <div className="space-y-4">
        <SkeletonBlock className="h-10 w-80 rounded-lg" />
        <SkeletonBlock className="h-4 w-96 rounded-md" />
        <SkeletonBlock className="h-[340px] w-full rounded-2xl" />
      </div>
      <div className="space-y-4">
        <SkeletonBlock className="h-[164px] w-full rounded-2xl" />
        <SkeletonBlock className="h-[104px] w-full rounded-2xl" />
      </div>
    </div>
  );
}

/** Release details on a computer (#1230): the heading, three cards of fields
 *  left, the dark count card and Credits right. Mirrors MetadataSection's
 *  desk layout. */
function DetailsDeskBodySkeleton() {
  return (
    <div className="mx-auto mt-6 hidden w-full max-w-[1120px] lg:block" aria-hidden="true">
      <SkeletonBlock className="h-3 w-36 rounded-md" />
      <SkeletonBlock className="mt-2 h-[30px] w-72 rounded-lg" />
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)_340px] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-4">
          <SkeletonBlock className="h-[300px] w-full rounded-2xl" />
          <SkeletonBlock className="h-[150px] w-full rounded-2xl" />
          <SkeletonBlock className="h-[150px] w-full rounded-2xl" />
        </div>
        <div className="space-y-4">
          <SkeletonBlock className="h-[76px] w-full rounded-2xl" />
          <SkeletonBlock className="h-[260px] w-full rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

/** The brief on a computer (#1230): the title line, then four columns, the
 *  cover down two rows. Mirrors the brief scene's own desk skeleton. */
function BriefDeskBodySkeleton() {
  return (
    <div className="hidden lg:block" aria-hidden="true">
      <SkeletonBlock className="h-[30px] w-40 rounded-lg" />
      <SkeletonBlock className="mt-2.5 h-3 w-64 rounded-md" />
      <div className="mt-5 grid grid-cols-4 gap-4">
        <SkeletonBlock className="row-span-2 h-[360px] w-full rounded-2xl" />
        <SkeletonBlock className="h-[172px] w-full rounded-2xl" />
        <SkeletonBlock className="col-span-2 h-[172px] w-full rounded-2xl" />
        <SkeletonBlock className="h-[172px] w-full rounded-2xl" />
        <SkeletonBlock className="h-[172px] w-full rounded-2xl" />
        <SkeletonBlock className="h-[172px] w-full rounded-2xl" />
        <SkeletonBlock className="col-span-2 h-[220px] w-full rounded-2xl" />
        <SkeletonBlock className="col-span-2 h-[220px] w-full rounded-2xl" />
      </div>
    </div>
  );
}

/** The desktop Pitch tab: heading, curators, editors left; the summary card
 *  and the kit checklist right. The shared PitchDeskSkeleton, so the scene and
 *  this frame are the same (#1550). */
function PitchDeskBodySkeleton() {
  return <PitchDeskSkeleton className="hidden lg:grid" />;
}

function TimelineBodySkeleton() {
  return (
    <>
      {/* Literal class strings, not interpolated: Tailwind extracts by static
          scan, so a `w-${n}` template produces a class that exists nowhere in
          the compiled stylesheet and silently renders at zero width. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <SkeletonBlock className="h-2.5 w-16 shrink-0 rounded-full" />
        <SkeletonBlock className="h-2.5 w-20 shrink-0 rounded-full" />
        <SkeletonBlock className="h-2.5 w-16 shrink-0 rounded-full" />
        <SkeletonBlock className="h-2.5 w-14 shrink-0 rounded-full" />
      </div>
      {Array.from({ length: 3 }).map((_, group) => (
        <div key={`tl-week-${group}`} className="space-y-2 pt-3">
          <div className="flex items-baseline justify-between gap-2">
            <SkeletonBlock className="h-3 w-28 shrink-0" />
            <SkeletonBlock className="h-2.5 w-16 shrink-0" />
          </div>
          {Array.from({ length: 3 }).map((__, row) => (
            <div key={`tl-row-${group}-${row}`} className="flex items-center gap-2 px-2 py-1.5">
              <SkeletonBlock className="h-2.5 w-2.5 shrink-0 rounded-full" />
              <SkeletonBlock className="h-3 min-w-0 flex-1" />
            </div>
          ))}
        </div>
      ))}
    </>
  );
}
