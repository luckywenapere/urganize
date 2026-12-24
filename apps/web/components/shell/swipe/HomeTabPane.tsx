'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight } from '@/components/icons';
import { useAuthStore } from '@/lib/auth-store';
import { isChappiHistoryEnabled } from '@/lib/chappi/history-flag';
import { countRollouts, focusMyTasks, selectMyTasks } from '@/lib/home-desktop/tasks';
import { briefPreview, homeGreeting, phoneActivities, todaysBrief } from '@/lib/home/phone-home';
import { lagosToday } from '@/lib/next-records';
import { TEAM_HREF } from '@/lib/team-page';
import type { MorningBrief } from '@/lib/chappi/morning-brief';
import { loadEarlierPage } from '@/stores/useChappiHistoryStore';
import { useReleaseStore } from '@/stores/useReleaseStore';
import { useSwipeNavStore } from '@/stores/useSwipeNavStore';
import { useTaskStore } from '@/stores/useTaskStore';
import { HOME_CARD, HOME_ROW_RULE, HOME_RULE } from '@/components/home-desktop/home-style';
import { MyTasksCard, type HomeTaskPlace } from '@/components/home-desktop/HomeTaskCards';
import { RolloutPathCard, RolloutPathCardSkeleton } from '@/components/home/RolloutPathCard';
import { PathDropSheet } from '@/components/home/PathDropSheet';
import { buildRolloutPath, pathRollouts } from '@/lib/home/rollout-path';
import { isRolloutPathEnabled } from '@/lib/home/rollout-path-flag';
import { homePathReleases, ownedReleaseIds, showsPathSkeleton } from '@/lib/home/rollout-path-home';
import { dropChoices, readChosenDrop, writeChosenDrop } from '@/lib/home/rollout-path-drops';
import { continueTarget, type PathSheet } from '@/lib/home/rollout-path-sheets';
import { markInviteShared, readInviteShared, readInviteSnooze, writeInviteSnooze } from '@/lib/home/rollout-path-snooze';
import { useWorkspaceIdentityStore } from '@/stores/useWorkspaceIdentityStore';
import { captureAnalyticsEvent } from '@/lib/analytics/client';
import { clearPlanStarted, readActed, readPlansStarted } from '@/lib/home/rollout-path-acted';
import { newlyDoneSteps, pathStepName, plansMade, whoActed, whoMadePlan } from '@/lib/home/rollout-path-events';
import { markPathViewed } from '@/lib/home/rollout-path-viewed';
import { showMain } from './main-thread';
import { TeamFeedCard } from './TeamFeedCard';
import { runWhenIdle, shouldBackgroundPrefetch } from '@/lib/connection';
import { lazyScreen, ScreenWaiting } from '@/components/app/lazyScreen';
import { Sheet } from '@/components/records/RecordParts';
import { WorkspaceViewLazy } from '@/components/workspace/WorkspaceViewLazy';

// What Continue opens, with the planner's questions behind it. Not needed until
// a tap, so it downloads once Home is up (#1786). A tap before then opens a
// sheet that says it is loading.
const RolloutPathSheet = lazyScreen(
  () => import('@/components/home/RolloutPathSheets').then((m) => m.RolloutPathSheet),
  (state, { onClose }) => (
    <Sheet label="Loading" onClose={onClose}>
      <ScreenWaiting {...state} />
    </Sheet>
  )
);

const HISTORY_ENABLED = isChappiHistoryEnabled();
const PATH_ENABLED = isRolloutPathEnabled();

/** The hour in Lagos, 0 to 23, for the greeting. */
function lagosHour(): number {
  const hour = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Africa/Lagos' }).format(new Date());
  return Number(hour) || 0;
}

/**
 * The Home tab of the three phone tabs (#1621, step 3 of
 * docs/notes/2026-12-18-phone-three-tabs-plan.md, mock docs/mocks/phone-three-tabs).
 * Top to bottom: today's morning brief (two lines, "Read the brief" opens the
 * assistant) or a plain greeting, then your activities (the same pick as Home
 * on a computer, cut to three, ticked the usual way). Last, what your team did (TeamFeedCard,
 * step 4). The path from #1614 will fill the activities slot while a rollout is
 * before its release day, so that slot keeps one skeleton height.
 */
export function HomeTabPane({ active }: { active: boolean }) {
  const viewerId = useAuthStore((state) => state.user?.id ?? '');
  const name = useAuthStore((state) => state.user?.name ?? null);
  const tasks = useTaskStore((state) => state.tasks);
  const releases = useReleaseStore((state) => state.releases);
  const loadCommandCenter = useReleaseStore((state) => state.loadCommandCenter);
  const [workLoaded, setWorkLoaded] = useState(false);
  const [brief, setBrief] = useState<{ status: 'loading' | 'done'; brief: MorningBrief | null }>({
    status: HISTORY_ENABLED ? 'loading' : 'done',
    brief: null,
  });
  const today = lagosToday();
  const memberCount = useWorkspaceIdentityStore((state) => state.memberCount);
  const invitedCount = useWorkspaceIdentityStore((state) => state.invitedCount);
  const teamLoadedFor = useWorkspaceIdentityStore((state) => state.loadedForUserId);
  // The path (#1614): which drop it follows (the one picked, remembered in
  // this browser), and what "Not now" and a copied link left here. Read after mount, never on the server.
  const [chosenReleaseId, setChosenReleaseId] = useState<string | null>(null);
  const [inviteSnoozedWeek, setInviteSnoozedWeek] = useState<string | null>(null);
  const [sharedReleaseIds, setSharedReleaseIds] = useState<ReadonlySet<string>>(() => new Set());
  const [browserReadFor, setBrowserReadFor] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [sheet, setSheet] = useState<Exclude<PathSheet, { kind: 'none' }> | null>(null);

  // Before paint, so coming back to Home never flashes the nearest drop first.
  useLayoutEffect(() => {
    if (!PATH_ENABLED || !viewerId) return;
    void useWorkspaceIdentityStore.getState().load();
    setChosenReleaseId(readChosenDrop(viewerId));
    setInviteSnoozedWeek(readInviteSnooze(viewerId));
    setSharedReleaseIds(new Set(readInviteShared(viewerId)));
    setBrowserReadFor(viewerId);
  }, [viewerId]);

  useEffect(() => {
    let live = true;
    void loadCommandCenter().finally(() => {
      if (live) setWorkLoaded(true);
    });
    return () => {
      live = false;
    };
  }, [loadCommandCenter]);

  // The brief is a turn in the one Assistant chat (#1207). The newest page is
  // read without opening the chat, so Home never moves what the chat shows.
  useEffect(() => {
    if (!HISTORY_ENABLED || !viewerId) return;
    let live = true;
    void loadEarlierPage(null).then((page) => {
      if (!live) return;
      setBrief({ status: 'done', brief: page ? todaysBrief(page.messages, today) : null });
    });
    return () => {
      live = false;
    };
  }, [today, viewerId]);

  const places = useMemo(() => {
    const map = new Map<string, HomeTaskPlace>();
    for (const release of releases) map.set(release.id, { title: release.title, artistName: release.artistName });
    return map;
  }, [releases]);
  const releaseDays = useMemo(() => new Map(releases.map((release) => [release.id, release.releaseDate ?? null])), [releases]);
  // Work given to nobody on a drop you own is yours (Oyin, decision 1). Behind
  // the path's switch for now, so the live list does not change before it.
  const owned = useMemo(() => ownedReleaseIds(releases, viewerId), [releases, viewerId]);
  const listOwned = PATH_ENABLED ? owned : undefined;
  const focus = useMemo(
    () => focusMyTasks(tasks, viewerId, releaseDays, today, listOwned),
    [tasks, viewerId, releaseDays, today, listOwned]
  );
  const mine = useMemo(
    () => phoneActivities(selectMyTasks(focus, viewerId, today, listOwned)),
    [focus, viewerId, today, listOwned]
  );
  const pathReleases = useMemo(
    () => (PATH_ENABLED ? homePathReleases(releases, viewerId, { memberCount, invitedCount, sharedReleaseIds }) : []),
    [releases, viewerId, memberCount, invitedCount, sharedReleaseIds]
  );
  const path = useMemo(() => {
    if (!PATH_ENABLED) return null;
    const built = buildRolloutPath({
      releases: pathReleases,
      tasks,
      viewerId,
      today,
      chosenReleaseId,
      inviteSnoozedWeek,
    });
    return built.mode === 'path' ? built : null;
  }, [pathReleases, viewerId, tasks, today, chosenReleaseId, inviteSnoozedWeek]);
  const rollouts = useMemo(() => countRollouts(focus), [focus]);

  // Counting the path (#1614 step 5). Nothing is counted until the work, the
  // team and what this browser remembers have loaded, or loading alone would
  // look like a step getting done.
  const countReady = workLoaded && browserReadFor === viewerId && teamLoadedFor === viewerId && viewerId !== '';
  const seenPathRef = useRef<typeof path>(null);

  // Viewed: once per drop and phase in this browser, and only with Home on screen (the pager
  // also mounts this page behind the other tabs).
  useEffect(() => {
    if (!countReady || !active || !path) return;
    if (!markPathViewed(viewerId, path.releaseId, path.phase)) return;
    captureAnalyticsEvent({
      name: 'rollout_path_viewed',
      properties: {
        phase: path.phase,
        steps: path.steps.length,
        open_steps: path.steps.filter((step) => step.state !== 'done').length,
        drops: path.others.length + 1,
      },
    });
  }, [active, countReady, path, viewerId]);

  // Step done: a step that turned done since the last look, and how.
  useEffect(() => {
    if (!countReady) return;
    const now = Date.now();
    // A plan started here is made after the planner has left Home, so it is
    // counted on the way back, from the drop's activities.
    const started = readPlansStarted();
    const planned = plansMade(started, tasks);
    for (const releaseId of planned) {
      const how = whoMadePlan(readActed(), started.get(releaseId) ?? now, now);
      clearPlanStarted(releaseId);
      captureAnalyticsEvent({ name: 'rollout_path_step_done', properties: { phase: 'first_visit', step: 'plan', how } });
    }
    const before = seenPathRef.current;
    seenPathRef.current = path;
    if (!path || !before) return;
    const how = whoActed(readActed(), now);
    for (const step of newlyDoneSteps(before, path, inviteSnoozedWeek === path.week.start)) {
      const name = pathStepName(step);
      if (name === 'plan' && planned.includes(path.releaseId)) continue;
      captureAnalyticsEvent({ name: 'rollout_path_step_done', properties: { phase: before.phase, step: name, how } });
    }
  }, [countReady, inviteSnoozedWeek, path, tasks]);
  // Cached work paints at once; an empty store waits for the first read.
  const workReady = workLoaded || tasks.length > 0;
  useEffect(() => {
    if (!workReady) return;
    return runWhenIdle(() => {
      if (!shouldBackgroundPrefetch()) return;
      RolloutPathSheet.preload();
      // The next tap is often a drop.
      WorkspaceViewLazy.preload();
    });
  }, [workReady]);

  const continuePath = () => {
    if (!path) return;
    const target = continueTarget(path, tasks, viewerId, owned);
    if (target.kind === 'none') return;
    const step = path.steps[path.current];
    if (step) {
      captureAnalyticsEvent({
        name: 'rollout_path_step_opened',
        properties: { phase: path.phase, step: pathStepName(step), opens: target.kind },
      });
    }
    setSheet(target);
  };

  // The drop picker (#1723): a pick is remembered in this browser until that drop is out.
  const pickDrop = (releaseId: string) => {
    setChosenReleaseId(releaseId);
    writeChosenDrop(viewerId, releaseId);
    setChoosing(false);
  };
  const coverOf = (releaseId: string) => {
    const release = releases.find((entry) => entry.id === releaseId);
    return release?.coverThumbUrl ?? release?.coverArtUrl ?? null;
  };

  const openAssistant = () => {
    void showMain();
    useSwipeNavStore.getState().go?.('urgans');
  };

  return (
    <div className="swipe-page mx-auto flex w-full max-w-[40rem] flex-col gap-4 px-5 pt-4" data-home-tab>
      {brief.status === 'loading' ? (
        <BriefCardSkeleton />
      ) : brief.brief ? (
        <BriefCard brief={brief.brief} onRead={openAssistant} />
      ) : (
        <section className={`${HOME_CARD} !px-5`} aria-label="Today">
          <h1 className="text-[20px] font-semibold leading-7 text-content-primary">{homeGreeting(lagosHour(), name)}</h1>
          <p className="mt-1 text-[15px] leading-[22px] text-content-secondary">Your brief comes at 8am.</p>
        </section>
      )}
      {/* One slot: the path (#1614) while a drop is before its release day, otherwise the list. */}
      <div data-home-slot="activities">
        {workReady ? (
          path ? (
            <RolloutPathCard
              path={path}
              onContinue={continuePath}
              coverUrl={coverOf(path.releaseId)}
              onChooseDrop={path.others.length ? () => setChoosing(true) : undefined}
            />
          ) : (
            <div className={`${HOME_CARD} !px-5`}>
              <MyTasksCard title="Your activities" pick={mine} today={today} places={places} rollouts={rollouts} seeAllHref={TEAM_HREF} />
            </div>
          )
        ) : showsPathSkeleton(PATH_ENABLED, releases, today) ? (
          <RolloutPathCardSkeleton picker={pathRollouts(pathReleases, today).length > 1} />
        ) : (
          <ActivitiesSkeleton />
        )}
      </div>
      {choosing && path ? (
        <PathDropSheet
          choices={dropChoices({ releases: pathReleases, tasks, viewerId, today, inviteSnoozedWeek })}
          currentId={path.releaseId}
          coverOf={coverOf}
          onPick={pickDrop}
          onClose={() => setChoosing(false)}
        />
      ) : null}
      {sheet && path ? (
        <RolloutPathSheet
          sheet={sheet}
          hasPlan={tasks.some((task) => task.releaseId === sheet.releaseId)}
          today={today}
          onClose={() => setSheet(null)}
          onInvited={() => setSharedReleaseIds(new Set(markInviteShared(viewerId, sheet.releaseId)))}
          onInviteSnooze={() => {
            writeInviteSnooze(viewerId, path.week.start);
            setInviteSnoozedWeek(path.week.start);
          }}
        />
      ) : null}
      <TeamFeedCard viewerId={viewerId} today={today} />
    </div>
  );
}

function BriefCard({ brief, onRead }: { brief: MorningBrief; onRead: () => void }) {
  const preview = briefPreview(brief);
  return (
    <section className={`${HOME_CARD} !px-5`} aria-label="Morning brief" data-home-brief>
      <p className="text-[13px] leading-[18px] text-content-secondary">{preview.heading}</p>
      <p className="mt-1.5 line-clamp-2 text-[15px] leading-[22px] text-content-primary">{preview.line}</p>
      <button
        type="button"
        onClick={onRead}
        className="motion-focus mt-3 inline-flex h-10 items-center gap-1.5 rounded-full text-[15px] font-semibold text-content-primary"
      >
        Read the brief
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </section>
  );
}

const BAR = 'animate-pulse rounded-full bg-bg-hover';

/** The brief card's shape: the date line, two lines of text, the button. */
function BriefCardSkeleton() {
  return (
    <div className={`${HOME_CARD} !px-5`} aria-busy="true">
      <span className="flex h-[18px] items-center">
        <span className={`block h-3 w-36 ${BAR}`} />
      </span>
      <span className="mt-1.5 flex h-[22px] items-center">
        <span className={`block h-3.5 w-full ${BAR}`} />
      </span>
      <span className="flex h-[22px] items-center">
        <span className={`block h-3.5 w-3/4 ${BAR}`} />
      </span>
      <span className="mt-3 flex h-10 items-center">
        <span className={`block h-3.5 w-28 ${BAR}`} />
      </span>
    </div>
  );
}

/** Your activities' shape: the head, then three rows. */
function ActivitiesSkeleton() {
  return (
    <div className={`${HOME_CARD} !px-5`} aria-busy="true">
      <div className={`flex min-h-[54px] items-center justify-between gap-3 border-b ${HOME_RULE} pb-2.5`}>
        <span className="flex items-center gap-3">
          <span className={`block h-9 w-7 ${BAR} !rounded-xl`} />
          <span>
            <span className="flex h-6 items-center">
              <span className={`block h-4 w-32 ${BAR}`} />
            </span>
            <span className="flex h-[18px] items-center">
              <span className={`block h-3 w-28 ${BAR}`} />
            </span>
          </span>
        </span>
        <span className={`block h-3 w-12 ${BAR}`} />
      </div>
      {[0, 1, 2].map((row) => (
        <div key={row} className={`flex min-w-0 items-center gap-3 border-t ${HOME_ROW_RULE} py-3 first:border-t-0`}>
          <span className="h-[22px] w-[22px] shrink-0 animate-pulse rounded-full bg-bg-hover" />
          <span className="min-w-0 flex-1">
            <span className="flex h-5 items-center">
              <span className={`block h-3.5 ${row % 2 ? 'w-40' : 'w-48'} ${BAR}`} />
            </span>
            <span className="flex h-4 items-center">
              <span className={`block h-3 w-28 ${BAR}`} />
            </span>
          </span>
          <span className={`h-3 w-14 shrink-0 ${BAR}`} />
        </div>
      ))}
    </div>
  );
}
