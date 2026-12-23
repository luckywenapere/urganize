'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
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
import { openPathPlanner, RolloutPathSheet } from '@/components/home/RolloutPathSheets';
import { buildRolloutPath, pathRollouts } from '@/lib/home/rollout-path';
import { isRolloutPathEnabled } from '@/lib/home/rollout-path-flag';
import { homePathReleases, nextDropId, ownedReleaseIds, showsPathSkeleton } from '@/lib/home/rollout-path-home';
import { continueTarget, type PathSheet } from '@/lib/home/rollout-path-sheets';
import { markInviteShared, readInviteShared, readInviteSnooze, writeInviteSnooze } from '@/lib/home/rollout-path-snooze';
import { useWorkspaceIdentityStore } from '@/stores/useWorkspaceIdentityStore';
import { captureAnalyticsEvent } from '@/lib/analytics/client';
import { markActed, readActed } from '@/lib/home/rollout-path-acted';
import { newlyDoneSteps, pathStepName, whoActed } from '@/lib/home/rollout-path-events';
import { showMain } from './main-thread';
import { TeamFeedCard } from './TeamFeedCard';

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
export function HomeTabPane() {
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
  // The path (#1614): which drop it follows, and what "Not now" and a copied
  // link left in this browser. Read after mount, never on the server.
  const [chosenReleaseId, setChosenReleaseId] = useState<string | null>(null);
  const [inviteSnoozedWeek, setInviteSnoozedWeek] = useState<string | null>(null);
  const [sharedReleaseIds, setSharedReleaseIds] = useState<ReadonlySet<string>>(() => new Set());
  const [sheet, setSheet] = useState<Exclude<PathSheet, { kind: 'none' | 'planner' }> | null>(null);

  useEffect(() => {
    if (!PATH_ENABLED || !viewerId) return;
    void useWorkspaceIdentityStore.getState().load();
    setInviteSnoozedWeek(readInviteSnooze(viewerId));
    setSharedReleaseIds(new Set(readInviteShared(viewerId)));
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

  // Counting the path (#1614 step 5). Viewed once per drop and phase while
  // Home is open; a step that turns done is counted with how it got done.
  const viewedRef = useRef<string | null>(null);
  const seenPathRef = useRef<typeof path>(null);
  const snoozedRef = useRef(false);
  useEffect(() => {
    if (!path) {
      seenPathRef.current = null;
      return;
    }
    const seenKey = `${path.releaseId}:${path.phase}`;
    if (viewedRef.current !== seenKey) {
      viewedRef.current = seenKey;
      captureAnalyticsEvent({
        name: 'rollout_path_viewed',
        properties: {
          phase: path.phase,
          steps: path.steps.length,
          open_steps: path.steps.filter((step) => step.state !== 'done').length,
          drops: path.others.length + 1,
        },
      });
    }
    const before = seenPathRef.current;
    seenPathRef.current = path;
    const done = newlyDoneSteps(before, path, snoozedRef.current);
    snoozedRef.current = false;
    if (done.length === 0 || !before) return;
    const how = whoActed(readActed(), Date.now());
    for (const step of done) {
      captureAnalyticsEvent({
        name: 'rollout_path_step_done',
        properties: { phase: before.phase, step: pathStepName(step), how },
      });
    }
  }, [path]);
  // Cached work paints at once; an empty store waits for the first read.
  const workReady = workLoaded || tasks.length > 0;

  const continuePath = () => {
    if (!path) return;
    const target = continueTarget(path, tasks, viewerId, owned);
    if (target.kind === 'none') return;
    markActed('tap');
    const step = path.steps[path.current];
    if (step) {
      captureAnalyticsEvent({
        name: 'rollout_path_step_opened',
        properties: { phase: path.phase, step: pathStepName(step), opens: target.kind },
      });
    }
    if (target.kind === 'planner') {
      openPathPlanner(target.releaseId);
      return;
    }
    setSheet(target);
  };

  // The next drop in the path's own order, wrapping round, so a third drop is reachable.
  const switchDrop = () => {
    if (!path) return;
    const next = nextDropId(pathRollouts(pathReleases, today).map((entry) => entry.id), path.releaseId);
    if (next) setChosenReleaseId(next);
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
            <RolloutPathCard path={path} onContinue={continuePath} onSwitch={path.others.length ? switchDrop : undefined} />
          ) : (
            <div className={`${HOME_CARD} !px-5`}>
              <MyTasksCard title="Your activities" pick={mine} today={today} places={places} rollouts={rollouts} seeAllHref={TEAM_HREF} />
            </div>
          )
        ) : showsPathSkeleton(PATH_ENABLED, releases, today) ? (
          <RolloutPathCardSkeleton />
        ) : (
          <ActivitiesSkeleton />
        )}
      </div>
      {sheet && path ? (
        <RolloutPathSheet
          sheet={sheet}
          hasPlan={tasks.some((task) => task.releaseId === sheet.releaseId)}
          today={today}
          onClose={() => setSheet(null)}
          onInvited={() => setSharedReleaseIds(new Set(markInviteShared(viewerId, sheet.releaseId)))}
          onInviteSnooze={() => {
            snoozedRef.current = true;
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
