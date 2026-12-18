'use client';
import { isWorkspacePath } from '@/lib/workspace-paths';

import { isBareKey } from '@/lib/keyboard-shortcuts';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { createPortal } from 'react-dom';
import dynamic from 'next/dynamic';
import {
  ACTIVITY_PUSHED_KEY,
  ACTIVITY_RETURN_KEY,
  activityPagePath,
  activityStep,
  activityStepList,
  parseActivityPageId,
  readSessionValue,
  resolveActivityReturn,
  writeSessionValue,
} from '@/lib/activity-page';
import { useActivityPageStore } from '@/stores/useActivityPageStore';
import type { ActivityStep } from '@/lib/activity-page';
import type { TaskDetailPatchInput } from '@/components/tasks/TaskDetailView';
import type { DependencyTaskSummary } from '@/components/tasks/TaskDependenciesSection';
import { UndoCompletionToast } from '@/components/tasks/UndoCompletionToast';
import { type ReleaseOption } from '@/lib/release-helpers';
import { isTypingTarget, type TaskDetail, type WorkspaceMember } from '@/lib/tasks';
import type { RolloutPhase, Task } from '@/types/tasks';
import { findDependents } from '@/lib/task-detail-desktop';
import { useTaskStore } from '@/stores/useTaskStore';
import { useAuthStore } from '@/lib/auth-store';
import { rememberTaskCanComment, seedTaskCanComment } from '@/lib/task-thread-access-seed';
import { supabase } from '@/lib/supabase/client';
import { isNetworkFailure } from '@/lib/offline/network-error';
import { isBrowserOnline } from '@/lib/offline/status';
import { enqueue } from '@/lib/offline/queue';
import { haptic } from '@/lib/haptics';
import { pickFields, revertFields, restoreRow, swapTempRow, takeRow } from '@/lib/optimistic';
import { buildPendingTask, optimisticTaskFields } from '@/lib/optimistic-task';
import { runWhenIdle, shouldBackgroundPrefetch } from '@/lib/connection';
import { SkeletonBlock } from '@/components/loading/SkeletonBlock';
import { useToast } from '@/components/shared/ToastProvider';
import {
  TASKS_CHANGED_EVENT,
  type QuickCreateDefaults,
  type TaskUIEngineBridge,
} from '@/components/tasks/TaskUIProvider';

// The task UI engine (URG-314 batch 6, 2026-10-16): everything behind
// useTaskUI() that is not the context itself. TaskUIProvider (the root
// layout's light half) loads this file on demand, on /home and /settings
// or the moment anything asks for a task surface or loads the task store, so
// /login, onboarding and the public pages never download the task store, the
// offline queue or the undo toast. It renders nothing on the server (the
// provider mounts it ssr:false) and nothing on the client until a task is open,
// a completion asks for a sheet, or the quick-create modal opens.

// The four task surfaces below are lazy (2026-10-15, perf pass URG-314).
// TaskUIProvider is mounted by AppShell for every page, /login included, so as
// static imports the detail pop-up (comments, attachments, pitch panel,
// dependencies), the quick-create modal and the two completion sheets rode in
// the root layout's render-blocking JavaScript of every route, around 60 KB
// minified, though none of them is on screen until someone opens a task or
// ticks one off. Each is now its own chunk, mounted only when it is needed,
// and warmed on idle (warmTaskSurfaces) on a connection that can afford it, so
// the first tap still opens instantly. ssr:false: none of them renders
// anything on the server.
const loadTaskDetailView = () => import('@/components/tasks/TaskDetailView');
const loadTaskQuickCreateModal = () => import('@/components/tasks/TaskQuickCreateModal');
const loadTaskOutcomeSheet = () => import('@/components/tasks/TaskOutcomeSheet');
const loadCoverArtPromptSheet = () => import('@/components/tasks/CoverArtPromptSheet');
const loadVouchSheet = () => import('@/components/tasks/VouchSheet');

const TaskDetailView = dynamic(() => loadTaskDetailView().then((m) => m.TaskDetailView), {
  ssr: false,
  loading: () => <TaskDetailLoading />,
});
const TaskQuickCreateModal = dynamic(
  () => loadTaskQuickCreateModal().then((m) => m.TaskQuickCreateModal),
  { ssr: false }
);
const TaskOutcomeSheet = dynamic(() => loadTaskOutcomeSheet().then((m) => m.TaskOutcomeSheet), {
  ssr: false,
});
const CoverArtPromptSheet = dynamic(
  () => loadCoverArtPromptSheet().then((m) => m.CoverArtPromptSheet),
  { ssr: false }
);
const VouchSheet = dynamic(() => loadVouchSheet().then((m) => m.VouchSheet), { ssr: false });

/** Fetch the task surfaces' chunks ahead of the first tap. Idempotent: the
 * bundler caches each import() promise. */
function warmTaskSurfaces() {
  void loadTaskDetailView().catch(() => undefined);
  void loadTaskQuickCreateModal().catch(() => undefined);
  void loadTaskOutcomeSheet().catch(() => undefined);
  void loadCoverArtPromptSheet().catch(() => undefined);
}

/** Shown for the moment the detail chunk is still downloading on a cold tap. */
function TaskDetailLoading() {
  return (
    <div className="space-y-4 lg:p-7" aria-busy="true" aria-label="Loading activity">
      <SkeletonBlock className="h-7 w-2/3 rounded-lg" />
      <SkeletonBlock className="h-4 w-1/3 rounded" />
      <SkeletonBlock className="h-24 rounded-xl" />
    </div>
  );
}

/** The completion sheets decide for themselves when to show (they read the
 * task store). Gating the mount on the same store fields keeps their chunks
 * from being requested at all until a completion asks for one. */
function TaskOutcomeSheetGate() {
  const active = useTaskStore((state) => Boolean(state.outcomePrompt));
  return active ? <TaskOutcomeSheet /> : null;
}

function CoverArtPromptSheetGate() {
  const active = useTaskStore((state) => Boolean(state.coverArtPrompt));
  return active ? <CoverArtPromptSheet /> : null;
}

function VouchSheetGate() {
  const active = useTaskStore((state) => Boolean(state.vouchPrompt));
  return active ? <VouchSheet /> : null;
}

type TaskDetailPayload = {
  task?: TaskDetail;
  error?: string;
};

type WorkspaceMembersPayload = {
  members?: WorkspaceMember[];
  error?: string;
};

type ReleaseSelectorPayload = {
  releases?: ReleaseOption[];
  error?: string;
};



/**
 * Internal render context — carries the per-task render state + callbacks so
 * `<TaskDetailInline />` can mount the in-place view from any consumer
 * (workspace center column, release detail page) without each consumer having
 * to wire up the ~15 props the detail body needs. The state still lives in
 * TaskUIProvider's closure; this context is just the conduit.
 */
type TaskDetailRenderState = {
  isOpen: boolean;
  isLoading: boolean;
  isLoadingMembers: boolean;
  error: string;
  task: TaskDetail | null;
  members: WorkspaceMember[];
  isUploadingAttachment: boolean;
  prerequisites: DependencyTaskSummary[];
  dependents: DependencyTaskSummary[];
  statusBlockerMessage: string;
  onBack: () => void;
  onSavePatch: (patch: TaskDetailPatchInput) => Promise<void>;
  onOpenPrerequisite: (taskId: string) => void;
  onDeleteTask: () => Promise<void>;
  onUploadAttachment: (file: File) => Promise<void>;
  onDeleteAttachment: (attachmentId: string) => Promise<void>;
  onSendComment: (content: string) => Promise<void>;
  onEditComment: (commentId: string, content: string) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
};

function toDependencySummary(candidate: Task): DependencyTaskSummary {
  return {
    id: candidate.id,
    title: candidate.title,
    status: candidate.status,
    dueDate: candidate.dueDate,
    completedAt: candidate.completedAt,
    assigneeName: candidate.assignee?.name || candidate.assignedTo || null,
    assigneeUserId: candidate.assignedToUserId,
  };
}

const TaskDetailRenderContext = createContext<TaskDetailRenderState | null>(null);

const OFFLINE_ENABLED = process.env.NEXT_PUBLIC_FEATURE_OFFLINE === 'true';

async function getAccessToken(): Promise<string> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  return session?.access_token || '';
}

async function getSessionUserId(): Promise<string> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  return session?.user?.id || '';
}

let offlineTaskCounter = 0;
function generateOfflineTaskId(): string {
  offlineTaskCounter += 1;
  return `offline-task-${Date.now()}-${offlineTaskCounter}`;
}

// Hard ceiling on every provider mutation. The modals disable their
// dismissal controls while a request is in flight, so a request that never
// settles must not be able to trap the user — a stalled fetch aborts here
// and surfaces as a normal, dismissible error instead.
const REQUEST_TIMEOUT_MS = 20_000;

async function requestJson<T>(input: string, init?: RequestInit): Promise<T> {
  const accessToken = await getAccessToken();
  if (!accessToken) {
    throw new Error('Session expired. Please sign in again.');
  }

  let response: Response;
  try {
    response = await fetch(input, {
      ...init,
      signal: init?.signal ?? AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        ...(init?.headers || {}),
      },
      cache: 'no-store',
    });
  } catch (error) {
    if (
      error instanceof DOMException &&
      (error.name === 'TimeoutError' || error.name === 'AbortError')
    ) {
      throw new Error('The request timed out. Check your connection and try again.');
    }
    throw error;
  }

  const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    throw new Error(String(payload.error || 'Request failed.'));
  }

  return payload as T;
}

function dispatchTasksChanged() {
  window.dispatchEvent(new CustomEvent(TASKS_CHANGED_EVENT));
}

function toReleaseQuery(release: ReleaseOption | null): string {
  return release?.title || '';
}


/** How long the task view's rollout and people lists are reused. */
const OPTIONS_FRESH_MS = 60_000;

export function TaskUIEngine({ bridge }: { bridge: TaskUIEngineBridge }) {
  const pathname = usePathname();
  const router = useRouter();
  // The activity the URL names, when this is an activity's own page (#1446).
  const pageTaskId = parseActivityPageId(pathname);
  const { pushToast } = useToast();
  const [activeTaskId, setActiveTaskId] = useState('');
  const [isTaskDrawerOpen, setIsTaskDrawerOpen] = useState(false);
  const [task, setTask] = useState<TaskDetail | null>(null);
  const [drawerError, setDrawerError] = useState('');
  // Inline message surfaced next to the drawer's status select when the user
  // attempts to mark a blocked task done. Cleared on the next successful patch
  // or when the drawer reopens.
  const [statusBlockerMessage, setStatusBlockerMessage] = useState('');
  // Prerequisite tasks resolved from the active task's dependency IDs, sourced
  // from the task store. Only release-detail navigation hydrates the store
  // today, so cross-release entries (Tasks page) may render an empty section.
  const storeTasks = useTaskStore((state) => state.tasks);
  // True while the augmented detail (comments, attachments, activity) is
  // being fetched. Drives section-level spinners in the drawer. The drawer
  // body itself renders as soon as `task` is non-null (hydrated from the
  // store), so this flag no longer gates the whole drawer — only the
  // augmented sections that aren't in the list-state task.
  const [isTaskLoading, setIsTaskLoading] = useState(false);
  const [isQuickCreateOpen, setIsQuickCreateOpen] = useState(false);
  // Latch: the quick-create modal's chunk is only requested once someone
  // first opens it, then the modal stays mounted so its close transition and
  // its reset-on-close effects behave exactly as they did before it was lazy.
  const [hasOpenedQuickCreate, setHasOpenedQuickCreate] = useState(false);
  if (isQuickCreateOpen && !hasOpenedQuickCreate) setHasOpenedQuickCreate(true);
  const [quickCreateDefaults, setQuickCreateDefaults] = useState<QuickCreateDefaults>({});
  const [quickTitle, setQuickTitle] = useState('');
  const [quickReleaseQuery, setQuickReleaseQuery] = useState('');
  const [quickSelectedRelease, setQuickSelectedRelease] = useState<ReleaseOption | null>(null);
  const [quickSelectedAssignee, setQuickSelectedAssignee] = useState<WorkspaceMember | null>(null);
  const [quickDueDate, setQuickDueDate] = useState('');
  const [isQuickSaving, setIsQuickSaving] = useState(false);
  const [quickError, setQuickError] = useState('');
  const [releases, setReleases] = useState<ReleaseOption[]>([]);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [isLoadingOptions, setIsLoadingOptions] = useState(false);
  const [, setIsOptionsLoaded] = useState(false);
  const [isUploadingAttachment, setIsUploadingAttachment] = useState(false);

  const shouldShowTaskShell = isWorkspacePath(pathname) || pathname === '/settings';

  // Warm the lazy task surfaces once someone is inside the app, on idle and
  // only on a connection that can afford speculative bytes (lib/connection).
  // /login and the public pages never pay for them.
  useEffect(() => {
    if (!shouldShowTaskShell || !shouldBackgroundPrefetch()) return;
    return runWhenIdle(warmTaskSurfaces, 5_000);
  }, [shouldShowTaskShell]);

  // Monotonically increasing sequence number for task patches. Each
  // `saveTaskPatch` call claims the next value; when its async response
  // returns, it only writes the returned task to local state if no newer
  // patch has been issued since. This drops out-of-order responses so rapid,
  // overlapping field edits can't clobber each other with a stale snapshot.
  const patchVersionRef = useRef(0);

  const loadingOptionsRef = useRef(false);
  // The rollout and people lists change rarely, so a task opened within a
  // minute of the last read reuses them instead of showing the assignee field
  // loading again (Nov 2, 2026, the load-wait audit).
  const optionsLoadedAtRef = useRef(0);
  // Whose lists they are: reused only for the same signed-in account, so a
  // sign-out and a different sign-in in the same tab never sees the last
  // account's people or rollouts (Codex review on #1037).
  const optionsUserIdRef = useRef<string | null>(null);
  const loadOptions = useCallback(async () => {
    if (loadingOptionsRef.current) {
      return;
    }
    const userId = useAuthStore.getState().user?.id ?? null;
    if (
      userId &&
      optionsUserIdRef.current === userId &&
      Date.now() - optionsLoadedAtRef.current < OPTIONS_FRESH_MS
    ) {
      return;
    }
    if (optionsUserIdRef.current !== userId) {
      // Another account's lists must not show while this one's load.
      setReleases([]);
      setMembers([]);
      setIsOptionsLoaded(false);
    }

    loadingOptionsRef.current = true;
    setIsLoadingOptions(true);
    try {
      const [releasePayload, membersPayload] = await Promise.all([
        // The ?view=selector param died 2026-07-10 — GET /api/releases now
        // returns the selector payload unconditionally.
        requestJson<ReleaseSelectorPayload>('/api/releases'),
        requestJson<WorkspaceMembersPayload>('/api/workspace/members'),
      ]);

      setReleases(Array.isArray(releasePayload.releases) ? releasePayload.releases : []);
      setMembers(Array.isArray(membersPayload.members) ? membersPayload.members : []);
      setIsOptionsLoaded(true);
      optionsLoadedAtRef.current = Date.now();
      optionsUserIdRef.current = userId;
    } finally {
      loadingOptionsRef.current = false;
      setIsLoadingOptions(false);
    }
  }, []);

  // Augmented fetch only — `task` is already hydrated optimistically from the
  // store by `openTask`. This fills in comments, attachments, and activity,
  // and refreshes any core fields that may have changed on the server. The
  // body never blocks on it.
  const loadTask = useCallback(
    async (taskId: string) => {
      if (!taskId) {
        return;
      }

      setIsTaskLoading(true);

      try {
        const payload = await requestJson<TaskDetailPayload>(`/api/tasks/${taskId}`);
        if (!payload.task) {
          throw new Error('Task not found.');
        }

        rememberTaskCanComment(payload.task, useAuthStore.getState().user?.id);
        setTask(payload.task);
        setDrawerError('');
      } catch (error) {
        console.error('Failed to load task detail:', error);
        // If the drawer already has hydrated content from the store, keep
        // it visible and just log. Only surface the error when we have
        // nothing to show.
        setTask((current) => {
          if (current && current.id === taskId) {
            return current;
          }
          setDrawerError(error instanceof Error ? error.message : 'Could not load task.');
          return current;
        });
      } finally {
        setIsTaskLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!activeTaskId || !isTaskDrawerOpen) {
      return;
    }

    // Both fetches run in parallel — neither blocks the body, which renders
    // immediately from the store-hydrated task.
    void loadOptions();
    void loadTask(activeTaskId);
  }, [activeTaskId, isTaskDrawerOpen, loadOptions, loadTask]);

  useEffect(() => {
    if (!shouldShowTaskShell) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) {
        return;
      }

      // A bare C only (URG-92): with ⌘, Ctrl or Alt held it is copy or
      // another app's shortcut, and must be left alone.
      if (event.key.toLowerCase() === 'c' && isBareKey(event) && !event.repeat) {
        event.preventDefault();
        setQuickCreateDefaults({});
        setIsQuickCreateOpen(true);
        void loadOptions();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [loadOptions, shouldShowTaskShell]);

  useEffect(() => {
    if (!isQuickCreateOpen || !quickCreateDefaults.releaseId || !releases.length) {
      return;
    }

    const nextRelease = releases.find((release) => release.id === quickCreateDefaults.releaseId) || null;
    setQuickSelectedRelease(nextRelease);
    setQuickReleaseQuery(toReleaseQuery(nextRelease));
  }, [isQuickCreateOpen, quickCreateDefaults.releaseId, releases]);

  const resetQuickCreate = () => {
    setQuickTitle('');
    setQuickReleaseQuery('');
    setQuickSelectedRelease(null);
    setQuickSelectedAssignee(null);
    setQuickDueDate('');
    setQuickCreateDefaults({});
    setQuickError('');
  };

  // Puts an activity's state in place without touching the URL. The activity
  // page calls this from its route (deep links, refreshes, Back/Forward);
  // openTask below adds the navigation.
  const showTask = useCallback(
    (taskId: string) => {
      setActiveTaskId(taskId);
      setIsTaskDrawerOpen(true);
      setDrawerError('');
      setStatusBlockerMessage('');

      // Hydrate the drawer instantly from the list-state task. The store's
      // ExecutionTask carries every core field the drawer body needs (title,
      // description, status, priority, due date, assignee, releaseId,
      // dependencies). The augmented detail (comments, attachments, activity)
      // arrives later via loadTask and is merged into this seed.
      //
      // If the task isn't in the store (e.g., opened via notification), we
      // fall back to null and the body renders the full skeleton until the
      // fetch completes.
      const storeTask = useTaskStore.getState().tasks.find((t) => t.id === taskId);
      if (storeTask) {
        setTask({
          ...storeTask,
          comments: [],
          // Best first-frame guess at hasTaskThreadAccess (assignee, creator,
          // or the viewer's remembered team-role answer) so the Chat card
          // opens in its final shape instead of swapping from the read-only
          // note to the composer when the fetch lands (the "double pop",
          // 2026-10-18). The server's answer still replaces it.
          canComment: seedTaskCanComment(storeTask, useAuthStore.getState().user?.id),
          attachments: [],
          activity: [],
          outcome: null,
        } as TaskDetail);
      } else {
        setTask(null);
      }
    },
    []
  );

  const clearTask = useCallback(() => {
    setIsTaskDrawerOpen(false);
    setDrawerError('');
    setStatusBlockerMessage('');
    // Clear the active task so the next open starts fresh — no flash of the
    // previous task's data while the new fetch is in flight.
    setActiveTaskId('');
    setTask(null);
  }, []);

  // Every activity opens its own page (#1446, founder 2026-11-29, replacing
  // the 2026-07-23 pop-up): openTask navigates to /activities/<id>,
  // the URL then drives the state (the effect below), and the page shows the
  // detail. The page you leave is remembered so Back returns to it. Opening
  // one activity from another (a prerequisite) keeps the first remembered
  // page, so Back always means "the list", never "the previous activity".
  const openTask = useCallback(
    (taskId: string) => {
      if (!taskId) return;
      // No showTask here: the URL effect below does it once the route has
      // changed. Setting state first would let that effect, still seeing the
      // old URL, clear it again on the same render.
      if (parseActivityPageId(window.location.pathname) !== null) {
        // Already on an activity page (a prerequisite, the stepper): swap the
        // entry in place, so Back still lands on the list in one press.
        if (readSessionValue(ACTIVITY_PUSHED_KEY)) writeSessionValue(ACTIVITY_PUSHED_KEY, taskId);
        router.replace(activityPagePath(taskId));
        return;
      }
      writeSessionValue(ACTIVITY_RETURN_KEY, `${window.location.pathname}${window.location.search}`);
      writeSessionValue(ACTIVITY_PUSHED_KEY, taskId);
      router.push(activityPagePath(taskId));
    },
    [router]
  );

  // Back to the list. When this tab opened the page from inside the app the
  // browser's own history already holds the list, so going back restores its
  // scroll and keeps Back/Forward honest. A page reached any other way (a
  // pasted link, a refresh after stepping) goes to the remembered page or the
  // activity's rollout instead; router.back() there could leave the app.
  const closeTask = useCallback(() => {
    const openId = parseActivityPageId(window.location.pathname);
    if (!openId) {
      clearTask();
      return;
    }
    useActivityPageStore.getState().markViewed(openId);
    const pushedHere = readSessionValue(ACTIVITY_PUSHED_KEY) === openId;
    writeSessionValue(ACTIVITY_PUSHED_KEY, null);
    if (pushedHere && window.history.length > 1) {
      router.back();
      return;
    }
    const releaseId =
      task?.id === openId
        ? task.releaseId
        : useTaskStore.getState().tasks.find((row) => row.id === openId)?.releaseId ?? null;
    router.push(resolveActivityReturn({ remembered: readSessionValue(ACTIVITY_RETURN_KEY), releaseId }));
  }, [clearTask, router, task]);

  // The URL is the source of truth for which activity is open.
  useEffect(() => {
    if (pageTaskId) {
      if (pageTaskId !== activeTaskId || !isTaskDrawerOpen) showTask(pageTaskId);
      return;
    }
    if (isTaskDrawerOpen) clearTask();
  }, [pageTaskId, activeTaskId, isTaskDrawerOpen, showTask, clearTask]);

  const openQuickCreate = useCallback(
    (defaults?: QuickCreateDefaults) => {
      setQuickCreateDefaults(defaults || {});
      // Seeded explicitly rather than relying on resetQuickCreate having
      // cleared it on close: passing '' when there is no prefill is what
      // guarantees one open's title can never leak into the next.
      setQuickTitle(defaults?.title ?? '');
      // A failure from a previous session's in-flight create can land after
      // the modal closed — never show that stale message over a fresh form.
      setQuickError('');
      setIsQuickCreateOpen(true);
      void loadOptions();
    },
    [loadOptions]
  );

  const closeQuickCreate = () => {
    setIsQuickCreateOpen(false);
    resetQuickCreate();
  };

  const refreshOpenTask = async () => {
    if (!activeTaskId) {
      return;
    }

    await loadTask(activeTaskId);
  };

  const saveTaskPatch = async (patch: {
    title?: string;
    description?: string | null;
    status?: string;
    dueDate?: string | null;
    assignedToUserId?: string | null;
    planKey?: boolean;
    phase?: RolloutPhase | null;
  }) => {
    if (!activeTaskId) {
      return;
    }

    // Claim this patch's place in the issue order. Any state write below only
    // lands if no newer patch has been issued by the time the response
    // returns — see `patchVersionRef`.
    const patchVersion = ++patchVersionRef.current;
    const isLatestPatch = () => patchVersion === patchVersionRef.current;

    // Route status→done through the store so the dependency blocker check
    // and the cascade-unlock both run. The store self-hydrates if the task
    // isn't loaded yet (cross-release entries from notifications or the
    // flat Tasks page), so the same path covers every entry point.
    if (patch.status === 'done') {
      const completed = await useTaskStore.getState().completeTask(activeTaskId);
      if (!isLatestPatch()) {
        return;
      }
      if (!completed) {
        // Empty error means the store IGNORED the click (a duplicate while
        // the previous complete/reopen was still in flight) — that's a
        // no-op, not a failure, so no banner.
        const blocker = useTaskStore.getState().error;
        setStatusBlockerMessage(blocker);
        return;
      }
      setStatusBlockerMessage('');
      await refreshOpenTask();
      dispatchTasksChanged();
      return;
    }

    // A status change (cancel, un-cancel, start, block...) is shown at once
    // (URG-389): the pop-up's status, the list row and the timeline all move
    // in the same frame instead of after a round trip, and both snap back if
    // the server refuses. Done is not here: it goes through the store above,
    // which has its own optimistic beat and rollback.
    const optimisticStatus = typeof patch.status === 'string' ? (patch.status as TaskDetail['status']) : null;
    const previousRowStatus = optimisticStatus
      ? useTaskStore.getState().tasks.find((row) => row.id === activeTaskId)?.status ?? null
      : null;
    const previousDetailStatus = optimisticStatus && task?.id === activeTaskId ? task.status : null;
    if (optimisticStatus) {
      setTask((current) => (current && current.id === activeTaskId ? { ...current, status: optimisticStatus } : current));
      const store = useTaskStore.getState();
      if (previousRowStatus !== null) {
        store.setTasks(
          store.tasks.map((row) => (row.id === activeTaskId ? { ...row, status: optimisticStatus } : row))
        );
      }
    }
    const rollbackStatus = () => {
      if (!optimisticStatus) return;
      if (previousDetailStatus !== null) {
        // Only if nothing newer has moved it since.
        setTask((current) =>
          current && current.id === activeTaskId && current.status === optimisticStatus
            ? { ...current, status: previousDetailStatus }
            : current
        );
      }
      if (previousRowStatus !== null) {
        const store = useTaskStore.getState();
        store.setTasks(
          store.tasks.map((row) =>
            row.id === activeTaskId && row.status === optimisticStatus ? { ...row, status: previousRowStatus } : row
          )
        );
      }
    };

    // Every other field (title, notes, date, who, phase, plan key) moves at
    // once too (#1514). On failure only the fields this edit wrote are put
    // back, and only where they still hold this edit's value, so a second
    // edit in flight is never wiped by the first one failing.
    const appliedFields = optimisticTaskFields(patch, members);
    const hasAppliedFields = Object.keys(appliedFields).length > 0;
    const detailBefore = hasAppliedFields && task?.id === activeTaskId ? pickFields<Task>(task, appliedFields) : null;
    const rowBeforeTask = hasAppliedFields
      ? useTaskStore.getState().tasks.find((row) => row.id === activeTaskId) ?? null
      : null;
    const rowBefore = rowBeforeTask ? pickFields<Task>(rowBeforeTask, appliedFields) : null;
    if (hasAppliedFields) {
      if (detailBefore) {
        setTask((current) =>
          current && current.id === activeTaskId ? ({ ...current, ...appliedFields } as TaskDetail) : current
        );
      }
      if (rowBefore) {
        const store = useTaskStore.getState();
        store.setTasks(store.tasks.map((row) => (row.id === activeTaskId ? { ...row, ...appliedFields } : row)));
      }
    }
    const rollbackFields = () => {
      if (detailBefore) {
        setTask((current) =>
          current && current.id === activeTaskId ? (revertFields<Task>(current, detailBefore, appliedFields) as TaskDetail) : current
        );
      }
      if (rowBefore) {
        const store = useTaskStore.getState();
        store.setTasks(
          store.tasks.map((row) =>
            row.id === activeTaskId ? (revertFields<Task>(row, rowBefore, appliedFields) as typeof row) : row
          )
        );
      }
    };

    try {
      const payload = await requestJson<TaskDetailPayload>(`/api/tasks/${activeTaskId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...patch,
          dueDate: patch.dueDate ? new Date(patch.dueDate).toISOString() : patch.dueDate,
        }),
      });

      if (payload.task) {
        // A newer patch superseded this one — discard this stale snapshot.
        // The newer patch's response (and its own list refresh) will carry
        // the authoritative state, so we skip every write here.
        if (!isLatestPatch()) {
          return;
        }
        setTask(payload.task);
        setDrawerError('');
        setStatusBlockerMessage('');
        // Sync the list row in place so every open surface (workspace
        // buckets, release detail list) reflects the edit IMMEDIATELY —
        // assignee cleared, title renamed, due date moved. The old
        // TASKS_CHANGED_EVENT lost its listeners when the legacy pages were
        // removed, so the store is the one live channel rows actually read.
        const fresh = payload.task;
        const taskStore = useTaskStore.getState();
        taskStore.setTasks(
          taskStore.tasks.map((row) =>
            row.id === fresh.id
              ? {
                  ...row,
                  title: fresh.title,
                  description: fresh.description,
                  status: fresh.status,
                  priority: fresh.priority,
                  dueDate: fresh.dueDate,
                  assignedToUserId: fresh.assignedToUserId,
                  assignee: fresh.assignee ?? null,
                  groupName: fresh.groupName,
                  groupColor: fresh.groupColor,
                  planKey: fresh.planKey,
                  phase: fresh.phase,
                  updatedAt: fresh.updatedAt,
                }
              : row
          )
        );
        dispatchTasksChanged();
        }
    } catch (error) {
      // Surface the failure in the drawer so the user knows their change
      // didn't persist. Re-fetch the task to revert any visual drift.
      const message = error instanceof Error ? error.message : 'Could not save changes.';
      console.error('Task patch failed:', error);
      // Undo this patch's optimistic status first, even if a newer patch was
      // issued: the guards above leave anything newer alone.
      rollbackStatus();
      rollbackFields();
      haptic('warning');
      setDrawerError(`Failed to save changes: ${message}`);
      if (!isLatestPatch()) {
        return;
      }
      if (activeTaskId) {
        try {
          const refreshed = await requestJson<TaskDetailPayload>(`/api/tasks/${activeTaskId}`, {
            method: 'GET',
          });
          if (refreshed.task && isLatestPatch()) {
            setTask(refreshed.task);
          }
        } catch (refreshError) {
          console.error('Task refetch after failed patch also failed:', refreshError);
        }
      }
    }
  };

  const createQuickTask = async () => {
    const trimmedTitle = quickTitle.trim();
    const releaseId = quickSelectedRelease?.id || quickCreateDefaults.releaseId || null;
    if (!trimmedTitle || !releaseId) {
      // The submit button is also disabled when these are missing; this is the
      // belt-and-braces guard against an Enter-key path that bypasses the
      // disabled state.
      return;
    }

    const quickCreatePayload = {
      title: trimmedTitle,
      releaseId,
      groupId: quickCreateDefaults.groupId || null,
      assignedToUserId: quickSelectedAssignee?.userId || null,
      dueDate: quickDueDate ? new Date(quickDueDate).toISOString() : null,
    };

    // Shown at once (#1514): the form closes and a stand-in row joins the list
    // straight away, marked pendingSync so nothing acts on it before the
    // server answers. Its id is an offline-style id on purpose: if the
    // connection drops, the same row becomes the offline queue's placeholder.
    // A refusal takes the row out and reopens the form with what was typed.
    const formSnapshot = {
      defaults: quickCreateDefaults,
      release: quickSelectedRelease,
      assignee: quickSelectedAssignee,
      dueDate: quickDueDate,
      title: quickTitle,
    };
    const tempId = generateOfflineTaskId();
    const pendingRow = buildPendingTask({
      id: tempId,
      title: quickCreatePayload.title,
      releaseId: quickCreatePayload.releaseId,
      createdBy: useAuthStore.getState().user?.id ?? '',
      nowIso: new Date().toISOString(),
      groupId: quickCreatePayload.groupId,
      assignedToUserId: quickCreatePayload.assignedToUserId,
      dueDate: quickCreatePayload.dueDate,
    });
    closeQuickCreate();
    {
      const taskStore = useTaskStore.getState();
      taskStore.setTasks([...taskStore.tasks, pendingRow as (typeof taskStore.tasks)[number]]);
    }
    dispatchTasksChanged();

    setIsQuickSaving(true);
    setQuickError('');
    try {
      const payload = await requestJson<TaskDetailPayload>(`/api/tasks`, {
        method: 'POST',
        body: JSON.stringify({
          ...quickCreatePayload,
          // Manually-created tasks are NOT compressed_runway — that flag is
          // template-only (set by lib/release-templates/instantiate.ts when
          // the computed offset lands before the release date). Past-due
          // manual tasks are genuine overdue, not catch-up. The server
          // mapper reads metadata.template.compressed_runway and defaults to
          // false when absent, which is the path we want here.
          autoGenerated: false,
          source: quickCreateDefaults.source || 'quick_create',
          // Added from a phase's own line (#1203): keep it in that phase.
          ...(quickCreateDefaults.phase ? { metadata: { phase: quickCreateDefaults.phase } } : {}),
        }),
      });

      // Swap the stand-in for the server's row in place (see the saveTaskPatch
      // note: the store is the live channel the lists read).
      {
        const taskStore = useTaskStore.getState();
        taskStore.setTasks(
          payload.task
            ? swapTempRow(taskStore.tasks, tempId, payload.task as (typeof taskStore.tasks)[number])
            : taskStore.tasks.filter((row) => row.id !== tempId)
        );
      }
      dispatchTasksChanged();

      if (payload.task?.id) {
        openTask(payload.task.id);
      }
    } catch (error) {
      // Offline (or a dropped connection mid-request): queue the create
      // instead of reporting it as a failure. The row appears immediately,
      // marked pendingSync so nothing tries to patch or complete it before
      // the queue replays it (lib/offline/queue.ts) and swaps in the real
      // server row. A network failure with the flag OFF, or any other kind
      // of error, falls through to the ordinary inline-error path below —
      // unchanged from before this feature existed.
      if (OFFLINE_ENABLED && (isNetworkFailure(error) || !isBrowserOnline())) {
        const userId = await getSessionUserId();
        if (userId) {
          const offlineId = tempId;

          // The queue item's id MUST be the placeholder row's id: sync.ts's
          // onSynced swaps the local row by matching `task.id === item.id`.
          // Without this, enqueue mints its own id, that match never holds,
          // and a task that synced perfectly well keeps showing "Waiting to
          // sync" until the next full reload.
          await enqueue({
            id: offlineId,
            kind: 'task_create',
            userId,
            payload: quickCreatePayload,
          });

          // The stand-in row is already in the list; it now waits on the queue.
          return;
        }
      }

      // Refused: take the stand-in row out and reopen the form with what was
      // typed, saying what went wrong. Nothing typed is lost.
      {
        const taskStore = useTaskStore.getState();
        taskStore.setTasks(taskStore.tasks.filter((row) => row.id !== tempId));
      }
      dispatchTasksChanged();
      haptic('warning');
      setQuickCreateDefaults(formSnapshot.defaults);
      setQuickTitle(formSnapshot.title);
      setQuickSelectedRelease(formSnapshot.release);
      setQuickReleaseQuery(toReleaseQuery(formSnapshot.release));
      setQuickSelectedAssignee(formSnapshot.assignee);
      setQuickDueDate(formSnapshot.dueDate);
      setQuickError(error instanceof Error ? error.message : "Couldn't save that. Try again.");
      setIsQuickCreateOpen(true);
    } finally {
      setIsQuickSaving(false);
    }
  };

  const deleteTask = async () => {
    if (!activeTaskId) {
      return;
    }

    // Gone at once (#1514): the row leaves the list and the pop-up closes in
    // the same frame. If the server refuses, the row goes back where it was.
    const deletedTaskId = activeTaskId;
    const taken = takeRow(useTaskStore.getState().tasks, deletedTaskId);
    useTaskStore.getState().setTasks(taken.list);
    closeTask();
    setTask(null);
    dispatchTasksChanged();

    try {
      await requestJson<{ ok: boolean }>(`/api/tasks/${deletedTaskId}`, {
        method: 'DELETE',
      });
    } catch (error) {
      console.error('Task delete failed:', error);
      if (taken.removed) {
        const store = useTaskStore.getState();
        store.setTasks(restoreRow(store.tasks, taken.removed, taken.index));
        dispatchTasksChanged();
      }
      haptic('warning');
      pushToast("Couldn't delete that activity. Try again.", 'error');
    }
  };

  // Comments were removed from the activity view (founder call,
  // 2026-07-23) — the /api/tasks/[id]/comments routes stay dormant.
  const uploadAttachment = async (file: File) => {
    if (!activeTaskId) {
      return;
    }

    setIsUploadingAttachment(true);
    try {
      const accessToken = await getAccessToken();
      if (!accessToken) {
        throw new Error('Session expired. Please sign in again.');
      }

      const formData = new FormData();
      formData.set('file', file);

      const response = await fetch(`/api/tasks/${activeTaskId}/attachments`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        body: formData,
      });

      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || 'Could not upload attachment.');
      }

      await refreshOpenTask();
    } catch (error) {
      setDrawerError(
        error instanceof Error ? error.message : 'Could not upload attachment.'
      );
    } finally {
      setIsUploadingAttachment(false);
    }
  };

  const deleteAttachment = async (attachmentId: string) => {
    if (!activeTaskId) {
      return;
    }

    try {
      await requestJson<{ attachments: TaskDetail['attachments'] }>(`/api/tasks/${activeTaskId}/attachments/${attachmentId}`, {
        method: 'DELETE',
      });
    } catch (error) {
      setDrawerError(error instanceof Error ? error.message : 'Could not delete the attachment.');
      return;
    }

    await refreshOpenTask();
  };

  // The task's chat thread (Release & Task Chat, Phase 1). All three go
  // through the existing /comments routes — already-shipped backend, narrowed
  // by ensureTaskThreadAccess — and refresh the open task the same way every
  // other mutation here does, rather than optimistically patching
  // state.task.comments: a thread's own ordering/author data is cheap to
  // re-fetch and this keeps one source of truth.
  const sendComment = async (content: string) => {
    if (!activeTaskId) {
      return;
    }

    await requestJson<{ comments: TaskDetail['comments'] }>(`/api/tasks/${activeTaskId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    });
    await refreshOpenTask();
  };

  const editComment = async (commentId: string, content: string) => {
    if (!activeTaskId) {
      return;
    }

    await requestJson<{ comments: TaskDetail['comments'] }>(
      `/api/tasks/${activeTaskId}/comments/${commentId}`,
      { method: 'PATCH', body: JSON.stringify({ content }) }
    );
    await refreshOpenTask();
  };

  const deleteComment = async (commentId: string) => {
    if (!activeTaskId) {
      return;
    }

    await requestJson<{ comments: TaskDetail['comments'] }>(
      `/api/tasks/${activeTaskId}/comments/${commentId}`,
      { method: 'DELETE' }
    );
    await refreshOpenTask();
  };

  // Hand the provider the real handlers. Calls made before this chunk arrived
  // were queued by the provider and replay now, in order.
  useEffect(
    () => bridge.register({ openTask, openQuickCreate, closeTask }),
    [bridge, closeTask, openQuickCreate, openTask]
  );

  // useTaskUI().isTaskOpen lives in the provider's state; keep it in step.
  useEffect(() => {
    bridge.setIsTaskOpen(isTaskDrawerOpen);
  }, [bridge, isTaskDrawerOpen]);

  const prerequisites = useMemo<DependencyTaskSummary[]>(() => {
    const ids = task?.dependencies || [];
    if (ids.length === 0) {
      return [];
    }

    const idSet = new Set(ids);
    return storeTasks.filter((candidate) => idSet.has(candidate.id)).map(toDependencySummary);
  }, [storeTasks, task?.dependencies]);

  // "Waiting on this" (#1251): the tasks whose dependencies name this one, from
  // the same store the prerequisites come from.
  const activeId = task?.id ?? null;
  const dependents = useMemo<DependencyTaskSummary[]>(
    () => (activeId ? findDependents(activeId, storeTasks).map(toDependencySummary) : []),
    [storeTasks, activeId]
  );

  // Plain object — saveTaskPatch / deleteTask / uploadAttachment / etc. are
  // recreated every render today (no useCallback wrap), so memoizing this
  // would either need the whole callback set wrapped (out of scope) or
  // include them in deps (defeating the memo). Recreating the value each
  // render mirrors how the previous TaskDetailDrawer's prop set churned
  // — no behavior change for the inline consumer.
  // "7 / 63": where the open activity sits in its rollout, in plan order.
  const stepTaskId = task?.id ?? null;
  const stepReleaseId = task?.releaseId ?? null;
  const step = useMemo(() => {
    if (!stepTaskId) return null;
    return activityStep(activityStepList(storeTasks, { id: stepTaskId, releaseId: stepReleaseId }), stepTaskId);
  }, [storeTasks, stepTaskId, stepReleaseId]);

  const renderValue: TaskDetailRenderState = {
    isOpen: isTaskDrawerOpen,
    isLoading: isTaskLoading,
    isLoadingMembers: isLoadingOptions,
    error: drawerError,
    task,
    members,
    isUploadingAttachment,
    prerequisites,
    dependents,
    statusBlockerMessage,
    onBack: closeTask,
    onSavePatch: saveTaskPatch,
    onOpenPrerequisite: openTask,
    onDeleteTask: deleteTask,
    onUploadAttachment: uploadAttachment,
    onDeleteAttachment: deleteAttachment,
    onSendComment: sendComment,
    onEditComment: editComment,
    onDeleteComment: deleteComment,
  };

  return (
    <TaskDetailRenderContext.Provider value={renderValue}>
      {hasOpenedQuickCreate ? (
      <TaskQuickCreateModal
        isOpen={isQuickCreateOpen}
        title={quickTitle}
        releaseQuery={quickReleaseQuery}
        selectedRelease={quickSelectedRelease}
        selectedAssignee={quickSelectedAssignee}
        dueDate={quickDueDate}
        releases={releases}
        members={members}
        isLoadingReleases={isLoadingOptions}
        isSaving={isQuickSaving}
        errorMessage={quickError}
        onClose={closeQuickCreate}
        onTitleChange={setQuickTitle}
        onReleaseQueryChange={setQuickReleaseQuery}
        onSelectRelease={(release) => {
          setQuickSelectedRelease(release);
          setQuickReleaseQuery(toReleaseQuery(release));
        }}
        onSelectAssignee={(member) => {
          setQuickSelectedAssignee(member);
        }}
        onDueDateChange={setQuickDueDate}
        pendingReleaseId={quickCreateDefaults.releaseId || null}
        onSubmit={createQuickTask}
      />
      ) : null}

      {/* The activity's own page (#1446, 2026-11-29, founder call: "each task
          opens its own page, like Linear"), replacing the 2026-07-23 pop-up.
          The route renders an empty slot; the detail is drawn into it from
          here, where its state and saves live. */}
      <ActivityPagePortal
        step={step}
        onStep={openTask}
      />

      {/* Global undo-completion toast. The store owns the lifecycle; this
          renders the affordance wherever TaskUIProvider is mounted (currently
          AppShell, which covers every authenticated dashboard surface). */}
      <UndoCompletionToast />

      {/* Post-completion check-in ("Done. How did it go?"). Rendered after the
          detail pop-up so a completion triggered from inside that pop-up
          stacks the sheet above it — both live on the z-[170] modal tier. The
          store decides whether this or the undo toast fires; never both. */}
      <TaskOutcomeSheetGate />

      {/* "Add the cover art", after a cover-art playbook step is ticked. Same
          tier and same either/or: the store picks exactly one bottom surface
          per completion, and this one outranks both of the above. */}
      <CoverArtPromptSheetGate />

      {/* "How was {first name} on this?", after ONE activity with a person
          from My People on it is marked done (Vouch, slice 1). Same tier, same
          either/or: below cover art, above the check-in and the toast. */}
      <VouchSheetGate />
    </TaskDetailRenderContext.Provider>
  );
}

/**
 * The activity page's body (#1446). The route (app/(workspace)/activities/[taskId])
 * renders an empty element and registers it in useActivityPageStore; this draws
 * TaskDetailView into it with the page controls (back arrow, "7 / 63", Copy
 * link). It replaces the 2026-07-23 pop-up: no scrim, no scroll lock, no focus
 * trap, because a page is not a dialog. The completion sheets still open above
 * it, as they did above the pop-up.
 */
function ActivityPagePortal({
  step,
  onStep,
}: {
  step: ActivityStep | null;
  onStep: (taskId: string) => void;
}) {
  const state = useContext(TaskDetailRenderContext);
  const slot = useActivityPageStore((s) => s.slot);
  const setFilledFor = useActivityPageStore((s) => s.setFilledFor);
  const openId = state?.isOpen ? state.task?.id ?? null : null;
  const drawing = Boolean(slot && state?.isOpen);

  // Tells the page its skeleton can go once the real detail is in the slot.
  useEffect(() => {
    setFilledFor(drawing ? openId : null);
  }, [drawing, openId, setFilledFor]);

  // Each activity starts at the top of the page, like any page you open.
  useLayoutEffect(() => {
    if (openId) window.scrollTo(0, 0);
  }, [openId]);

  const [copiedFor, setCopiedFor] = useState<string | null>(null);
  useEffect(() => {
    if (!copiedFor) return;
    const timer = window.setTimeout(() => setCopiedFor(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copiedFor]);

  if (!state || !slot || !state.isOpen) return null;

  const copyLink = () => {
    const id = state.task?.id;
    if (!id) return;
    const url = `${window.location.origin}${activityPagePath(id)}`;
    void navigator.clipboard
      ?.writeText(url)
      .then(() => setCopiedFor(id))
      .catch(() => {
        // Clipboard refused (an old browser, no permission): the address bar
        // already holds the same link.
      });
  };

  return createPortal(
    <TaskDetailView
      isLoading={state.isLoading}
      isLoadingMembers={state.isLoadingMembers}
      error={state.error}
      task={state.task}
      members={state.members}
      isUploadingAttachment={state.isUploadingAttachment}
      prerequisites={state.prerequisites}
      dependents={state.dependents}
      statusBlockerMessage={state.statusBlockerMessage}
      onBack={state.onBack}
      onSavePatch={state.onSavePatch}
      onOpenPrerequisite={state.onOpenPrerequisite}
      onDeleteTask={state.onDeleteTask}
      onUploadAttachment={state.onUploadAttachment}
      onDeleteAttachment={state.onDeleteAttachment}
      onSendComment={state.onSendComment}
      onEditComment={state.onEditComment}
      onDeleteComment={state.onDeleteComment}
      page={{
        step,
        onStep,
        onCopyLink: copyLink,
        linkCopied: copiedFor !== null && copiedFor === state.task?.id,
      }}
    />,
    slot
  );
}
