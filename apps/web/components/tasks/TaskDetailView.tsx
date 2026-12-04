'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlignLeft,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  CircleDot,
  Layers,
  Link2,
  Pin,
  Sparkles,
  Trash2,
  UserCircle2,
  X,
} from '@/components/icons';
import { useReleaseStore } from '@/stores/useReleaseStore';
import { TaskCompletionCheckbox } from '@/components/tasks/TaskCompletionCheckbox';
import { TaskMemberSelect } from '@/components/tasks/TaskMemberSelect';
import { TaskPersonSelect } from '@/components/tasks/TaskPersonSelect';
import { ChaseByNumberForm, TaskChaseTrail, useTaskWhatsappChase } from '@/components/tasks/TaskWhatsappChase';
import { EditorialPitchPanel } from '@/components/tasks/EditorialPitchPanel';
import { SmartLinkTaskPanel } from '@/components/tasks/SmartLinkTaskPanel';
import { isSmartLinkTask } from '@/lib/smart-link-task';
import { FindSomeoneRow } from '@/components/directory/FindSomeoneRow';
import { BriefToggleRow } from './BriefToggleRow';
import { isEditorialPitchTask } from '@/lib/editorial-pitch';
import { showEditorialPitch } from '@/lib/release-out';
import { ShareLoginActions } from '@/components/team/ShareLoginActions';
import { supabase } from '@/lib/supabase/client';
import { errorMessage } from '@/lib/errors';
import {
  TaskDependenciesSection,
  type DependencyTaskSummary,
} from '@/components/tasks/TaskDependenciesSection';
import {
  formatFileSize,
  getRelativeDueLabel,
  getTaskStatusLabel,
  isClosedStatus,
  isEventMilestone,
  isTypingTarget,
  type TaskDetail,
  type TaskStatus,
  type WorkspaceMember,
} from '@/lib/tasks';
import { TASK_OUTCOME_LABELS } from '@/lib/task-outcomes';
import {
  dueDateOnlyValue,
  dueDateTimeLocalValue,
  isDateOnlyDue,
  selectableTaskStatuses,
} from '@/lib/task-detail-fields';
import {
  ROLLOUT_PHASE_LABELS,
  ROLLOUT_PHASE_ORDER,
  isRolloutPhase,
  resolveTaskPhase,
  type RolloutPhase,
} from '@/lib/rollout-phases';
import { buildTaskDetailSubtitle } from '@/lib/task-detail-summary';
import { SkeletonBlock } from '@/components/loading/SkeletonBlock';
import { isNativePlatform } from '@/lib/platform';
import { openExternalUrl } from '@/lib/external-link';
import { ThreadMessageList } from '@/components/threads/ThreadMessageList';
import { ThreadComposer } from '@/components/threads/ThreadComposer';
import type { ThreadMessage } from '@/types/thread';
import type { ActivityStep } from '@/lib/activity-page';
import { useNextMovesStore } from '@/stores/useNextMovesStore';
import { useAuthStore } from '@/lib/auth-store';
import { useChappiStore } from '@/stores/useChappiStore';
import { assistantHref } from '@/lib/assistant-chats';
import { useIsDesktopViewport } from '@/components/workspace/useIsDesktopViewport';
import {
  buildBlockedBanner,
  buildLateBanner,
  buildProvenanceLine,
  firstUnmetDependency,
  formatDayInWords,
  moveToThisWeekDate,
} from '@/lib/task-detail-desktop';
import {
  DESKTOP_CONTROL_CLASS,
  DESKTOP_DARK_BUTTON_CLASS,
  DESKTOP_GHOST_BUTTON_CLASS,
  DesktopBanner,
  DesktopField,
  DesktopLinkedTasks,
  DesktopMoreMenu,
} from '@/components/tasks/TaskDetailDesktopParts';

// Feature flag (URG-203): task attachments stay dark until
// NEXT_PUBLIC_FEATURE_TASK_ATTACHMENTS is 'true' (URG-182 precedent — same
// pattern as release-level file storage, a separate flag). Off by default;
// existing task_attachments rows and task-attachments bucket objects are
// untouched, this only hides the section and gates the API routes.
const TASK_ATTACHMENTS_ENABLED = process.env.NEXT_PUBLIC_FEATURE_TASK_ATTACHMENTS === 'true';

// Post-completion check-in. Off by default; when off this view simply never
// renders the Outcome section (the read path returns null too).
const TASK_OUTCOMES_ENABLED = process.env.NEXT_PUBLIC_FEATURE_TASK_OUTCOMES === 'true';

const CHAT_OPEN_STORAGE_KEY = 'urganize.task-chat-open';
// The activity chat is hidden (founder, 2026-10-26: nobody used it). Data and
// routes stay; set true to bring the section back.
const TASK_CHAT_ENABLED = false;

// "Ask AI about this" needs the assistant (#1251).
const CHAPPI_ENABLED = process.env.NEXT_PUBLIC_FEATURE_CHAPPI === 'true';

// "To Do" reads "To do" on the desktop pop-up (#1251): sentence case.
const sentenceCase = (label: string) => label.charAt(0) + label.slice(1).toLowerCase();

// The status dot in the desktop pop-up's Status field.
const STATUS_DOT_CLASS: Partial<Record<TaskStatus, string>> = {
  in_progress: 'bg-status-warning',
  done: 'bg-brand',
  blocked: 'bg-status-error',
};

// 2026-07-23 (founder calls): the Priority selector, the Tag row, and the
// Activity feed were all removed from this view. Priority is gone as a
// feature (no selector anywhere; rows no longer color by it); tags are gone
// from this surface; the per-task activity feed (the task_activity audit
// trail) is no longer rendered. Restore any of them from git history.

// Bare icon + value rows (2026-09-05, founder call: emulate Google Calendar's
// event pop-up). This replaced a labelled two-column grid whose 6.5rem label
// column read Status / Assignee / Due date. The icon now carries what the label
// used to say, which buys back real width on a phone.
//
// The controls stay inline-editable and keep autosaving — only their CHROME
// went. A read-only view with a pencil that opens an editor was offered and
// rejected: it costs a click on every edit, and the noise was coming from the
// labels and boxes, not from the fields being live.
//
// `group` is load-bearing: each row's chevron, and the date input's own picker
// indicator, are invisible at rest and revealed by group-hover/focus-within, so
// a row reads as plain text until you approach it.
const DETAIL_ROW_CLASS = 'group flex items-center gap-3';
const DETAIL_ICON_CLASS = 'h-4 w-4 shrink-0 text-content-tertiary';
// The control column: capped so the hover box does not span the whole modal.
const DETAIL_FIELD_CLASS = 'min-w-0 flex-1 sm:max-w-[320px]';
// appearance-none is what lets a native <select> read as plain text — without
// it the OS arrow shows at rest and no amount of border removal helps.
//
// The old class hardcoded [color-scheme:dark], which forced a dark native popup
// onto a cream page in light mode. globals.css already sets color-scheme per
// theme, so dropping it is the fix. (AssetUploadControl keeps that hardcode
// deliberately for a boxed dark control; this is not that.)
//
// Every hover style in this view is wrapped in [@media(hover:hover)]
// (2026-10-18): on a phone a tap leaves a sticky :hover at its point, so the
// box and chevron showed on whichever field sat under the finger as the sheet
// slid up, then moved to the next field when the layout shifted.
const PROPERTY_CONTROL_CLASS =
  'motion-focus h-9 w-full appearance-none rounded-lg border border-transparent bg-transparent px-2 text-sm text-content-primary transition-colors [@media(hover:hover)]:hover:border-stroke-default [@media(hover:hover)]:hover:bg-bg-elevated focus:border-brand focus:bg-bg-elevated';

// A task's release is set at creation and fixed thereafter — the inline view is
// the edit surface, and re-homing tasks across releases is intentionally not a
// supported operation. `releaseId` and `groupId` are kept off this whitelist so
// even an accidental wire-format call from this surface gets caught at the type
// boundary. Re-exported so TaskUIProvider's render context can reference the
// same shape without a parallel definition drifting.
export type TaskDetailPatchInput = {
  title?: string;
  description?: string | null;
  status?: TaskStatus;
  dueDate?: string | null;
  assignedToUserId?: string | null;
  /** Pin to the rollout's key activities, or tuck behind "Show all" (URG-258). */
  planKey?: boolean;
  /** Pre-release, Release or Post-release (URG-292); null follows the date. */
  phase?: RolloutPhase | null;
};

type TaskDetailViewProps = {
  /**
   * True while the augmented task detail (comments, attachments, activity)
   * is being fetched. The body renders as soon as `task` is non-null; this
   * flag drives spinners inside the comments / attachments / activity
   * sections only.
   */
  isLoading: boolean;
  isLoadingMembers?: boolean;
  error: string;
  task: TaskDetail | null;
  members: WorkspaceMember[];
  isUploadingAttachment: boolean;
  prerequisites: DependencyTaskSummary[];
  /** The tasks that wait on this one: "Waiting on this" on a computer (#1251). */
  dependents?: DependencyTaskSummary[];
  statusBlockerMessage: string;
  /** Back to the task list. Replaces the drawer's onClose. */
  onBack: () => void;
  onSavePatch: (patch: TaskDetailPatchInput) => Promise<void>;
  onOpenPrerequisite: (taskId: string) => void;
  onDeleteTask: () => Promise<void>;
  onUploadAttachment: (file: File) => Promise<void>;
  onDeleteAttachment: (attachmentId: string) => Promise<void>;
  onSendComment: (content: string) => Promise<void>;
  onEditComment: (commentId: string, content: string) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
  /**
   * Set when this renders as the activity's own page (#1446) rather than the
   * old pop-up: a back arrow replaces the close X, and the page adds the
   * "7 / 63" stepper and Copy link.
   */
  page?: ActivityPageNav;
};

export type ActivityPageNav = {
  step: ActivityStep | null;
  onStep: (taskId: string) => void;
  onCopyLink: () => void;
  linkCopied: boolean;
};

/**
 * Task detail body. Since 2026-07-23 this renders inside the pop-up shell
 * (`TaskDetailModal` in TaskUIProvider) — the modal owns the overlay, scrim,
 * entrance animation, and scroll containment; this component owns the fields:
 * Title, Status, Assignee, Due date, Dependencies, Notes, Attachments,
 * Delete. `onBack` closes the modal (the header X + Escape).
 *
 * (Comments were cut from this view on 2026-07-23; this line claimed otherwise
 * until 2026-09-05.)
 */
export function TaskDetailView({
  isLoading,
  isLoadingMembers = false,
  error,
  task,
  members,
  isUploadingAttachment,
  prerequisites,
  dependents = [],
  statusBlockerMessage,
  onBack,
  onSavePatch,
  onOpenPrerequisite,
  onDeleteTask,
  onUploadAttachment,
  onDeleteAttachment,
  onSendComment,
  onEditComment,
  onDeleteComment,
  page,
}: TaskDetailViewProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedAssignee, setSelectedAssignee] = useState<WorkspaceMember | null>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  // Chase by number (#1119): someone outside the app, chased on WhatsApp.
  const chase = useTaskWhatsappChase(task?.id ?? null);

  // Invite-a-teammate-by-email, right from the task drawer (founder request,
  // 2026-08-17): a manager who's assigning work and realizes the person isn't
  // on the roster yet shouldn't have to abandon the task and go to Settings.
  // Reuses the same POST /api/workspace/members/invite call and the same
  // Copy/WhatsApp/Email share prompt (ShareLoginActions) TeammatesSection and
  // the Team-logins flow already use, so the result is identical wherever it
  // was started from.
  const [inviteEmail, setInviteEmail] = useState('');
  const [isInviting, setIsInviting] = useState(false);
  const [inviteMessage, setInviteMessage] = useState('');
  const [inviteError, setInviteError] = useState('');
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  // The invite form is collapsed behind a link in the assignee menu's footer,
  // so the resting menu is a clean list of people.
  const [inviteOpen, setInviteOpen] = useState(false);
  // The chat folds to a single line. The choice is remembered per browser, so
  // someone who keeps it shut is not asked to shut it on every activity.
  //
  // With no saved choice it follows the thread: open when there are messages to
  // read, folded when it is empty, so an empty chat does not take a third of the
  // card from the fields people actually came to edit.
  const [savedChatOpen, setSavedChatOpen] = useState<boolean | null>(null);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CHAT_OPEN_STORAGE_KEY);
      if (saved === 'true' || saved === 'false') setSavedChatOpen(saved === 'true');
    } catch {
      // Storage can be blocked; the chat just follows the thread.
    }
  }, []);
  const chatOpen = savedChatOpen ?? (task ? task.comments.length > 0 : false);
  const toggleChat = () => {
    const next = !chatOpen;
    setSavedChatOpen(next);
    try {
      window.localStorage.setItem(CHAT_OPEN_STORAGE_KEY, String(next));
    } catch {
      // Not saved; still toggles for this view.
    }
  };

  // The release this activity belongs to, for the header. The fetched detail
  // carries `task.release`; the optimistic store-seeded task may not, so fall
  // back to resolving `releaseId` against the release store.
  const storeReleases = useReleaseStore((state) => state.releases);
  const releaseTitle =
    task?.release?.title ??
    (task?.releaseId ? storeReleases.find((r) => r.id === task.releaseId)?.title : null) ??
    null;
  // The phase this activity shows under when nothing is stored (URG-292), for
  // the "From its date" option's label.
  const releaseDateForPhase = task?.releaseId
    ? storeReleases.find((r) => r.id === task.releaseId)?.releaseDate ?? null
    : null;
  const datePhase = task ? resolveTaskPhase({ dueDate: task.dueDate }, releaseDateForPhase) : null;
  // The desktop layout (#1251): one branch mounts, never both, so the fields'
  // own fetches (find someone, the brief switch, people) run once.
  const isDesktop = useIsDesktopViewport();
  const router = useRouter();
  const viewerUserId = useAuthStore((state) => state.user?.id ?? null);
  const storeRelease = task?.releaseId ? storeReleases.find((r) => r.id === task.releaseId) : undefined;
  const artistName = task?.release?.artistName || storeRelease?.artistName || null;
  const releaseType = storeRelease?.releaseType ?? null;

  // Title is a textarea (so long titles WRAP on narrow screens instead of
  // cropping inside a single-line input) that auto-grows to fit its content.
  // Re-measured when its width changes and once the display font has loaded,
  // and its own scroll pinned to the top (2026-10-11): measured too early, the
  // box came out shorter than the heading and showed only the bottom of it.
  useEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    const fit = () => {
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
      el.scrollTop = 0;
    };
    fit();
    let cancelled = false;
    void document.fonts?.ready.then(() => {
      if (!cancelled) fit();
    });
    let width = el.clientWidth;
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            if (el.clientWidth === width) return;
            width = el.clientWidth;
            fit();
          })
        : null;
    observer?.observe(el);
    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, [title]);

  useEffect(() => {
    if (!task) {
      return;
    }

    setTitle(task.title);
    setDescription(task.description || '');
    setSelectedAssignee(task.assignee || null);
    // Keyed on the task's id for the same reason as the invite reset below:
    // the drawer's async detail fetch (and every field save) hands back a new
    // `task` reference for the SAME activity, and re-seeding on that wiped
    // whatever the user was mid-way through typing — a title, or a teammate's
    // name in the assignee search. Only switching activities should reseed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task?.id]);

  // Keyed on the task's id, not the whole `task` object: an unrelated field
  // save (status, due date, ...) gives the parent a new `task` reference for
  // the SAME task, and that must not wipe an invite the user is mid-typing.
  // Only actually switching which task is open should reset this.
  useEffect(() => {
    setInviteEmail('');
    setIsInviting(false);
    setInviteMessage('');
    setInviteError('');
    setInviteUrl(null);
    // Collapse the invite form too, or the next activity opens with the
    // previous one's still expanded.
    setInviteOpen(false);
  }, [task?.id]);

  // Escape closes the pop-up. Typing-target guard prevents Escape from
  // closing the modal while the user is mid-edit in a textarea/input.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      // On the page, a sheet or dialog open above it (the completion check-in,
      // a confirm) owns the keyboard: Escape closes that, not the page.
      if (page && document.querySelector('[aria-modal="true"]')) return;
      if (event.key === 'Escape') {
        onBack();
        return;
      }
      // J and K step through the rollout on the page, as in Linear.
      if (!page?.step) return;
      const key = event.key.toLowerCase();
      const target = key === 'j' ? page.step.nextId : key === 'k' ? page.step.previousId : null;
      if (target) {
        event.preventDefault();
        page.onStep(target);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBack, page]);

  const handleInviteTeammate = async () => {
    const email = inviteEmail.trim().toLowerCase();
    if (!email || !/\S+@\S+\.\S+/.test(email)) {
      setInviteError('Enter a valid email.');
      return;
    }

    setIsInviting(true);
    setInviteError('');
    setInviteMessage('');
    setInviteUrl(null);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) throw new Error('Session expired. Please sign in again.');

      const response = await fetch('/api/workspace/members/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        // 'team-member' — the same role a manager would pick for someone
        // being assigned work, not one of the artist/viewer roles that need
        // an extra picker this compact a control has no room for.
        body: JSON.stringify({ email, role: 'team-member' }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        inviteUrl?: string | null;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error || 'Could not invite teammate.');
      }

      useNextMovesStore.getState().markHasTeam();
      setInviteEmail('');
      if (payload.inviteUrl) {
        setInviteUrl(payload.inviteUrl);
        setInviteMessage('Invite link created. Share it with your teammate.');
      } else {
        setInviteMessage('Already on this team.');
      }
    } catch (err) {
      setInviteError(errorMessage(err, 'Could not invite teammate.'));
    } finally {
      setIsInviting(false);
    }
  };

  const due = task ? getRelativeDueLabel(task) : { label: 'No due date', isOverdue: false };

  const subtitleSegments = task
    ? buildTaskDetailSubtitle({
        statusLabel: getTaskStatusLabel(task.status),
        isEventMilestone: isEventMilestone(task),
        releaseTitle,
        dueLabel: due.label,
        isOverdue: due.isOverdue,
      })
    : [];

  // Invite a teammate without leaving for Settings. Same result you would get
  // there: a link the teammate opens to choose their own password — see the
  // Team logins Working note in CLAUDE.md.
  //
  // Since 2026-09-05 this renders inside the assignee menu rather than as a
  // permanent row in the body. The moment you want someone who is not on the
  // list is the moment you are looking at the list, and a form that is only
  // occasionally wanted should not hold a line of the pop-up at all times.
  const inviteFooter = (
    <div className="p-2">
      {chase.available ? (
        <div className="mb-1 border-b border-stroke-subtle pb-1">
          <ChaseByNumberForm
            onGive={async (name, phone) => {
              const result = await chase.give(name, phone);
              if (!('error' in result)) setSelectedAssignee(null);
              return result;
            }}
          />
        </div>
      ) : null}
      {inviteUrl ? (
        <div className="space-y-2 p-1">
          <p className="text-xs text-content-secondary">{inviteMessage}</p>
          <ShareLoginActions url={inviteUrl} releaseTitle={releaseTitle} variant="inline" />
          <button
            type="button"
            onClick={() => {
              setInviteUrl(null);
              setInviteMessage('');
            }}
            className="motion-focus text-[11px] font-medium text-content-tertiary underline-offset-2 [@media(hover:hover)]:hover:text-content-primary [@media(hover:hover)]:hover:underline"
          >
            Invite someone else
          </button>
        </div>
      ) : inviteOpen ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void handleInviteTeammate();
          }}
          className="flex items-center gap-2"
        >
          <label className="min-w-0 flex-1">
            <span className="sr-only">Teammate&apos;s email</span>
            <input
              type="email"
              autoFocus
              value={inviteEmail}
              onChange={(event) => setInviteEmail(event.target.value)}
              placeholder="teammate@email.com"
              className="motion-focus h-9 w-full rounded-lg border border-stroke-control bg-bg-elevated px-2 text-sm text-content-primary transition-colors focus:border-brand"
            />
          </label>
          <button
            type="submit"
            disabled={isInviting || !inviteEmail.trim()}
            className="motion-focus motion-press h-9 shrink-0 rounded-lg border border-stroke-default bg-bg-surface px-3 text-sm font-semibold text-content-primary transition-colors [@media(hover:hover)]:hover:bg-bg-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isInviting ? 'Inviting…' : 'Invite'}
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setInviteOpen(true)}
          className="motion-focus flex w-full items-center gap-2.5 rounded-lg px-1 py-1.5 text-left text-sm text-content-secondary transition-colors [@media(hover:hover)]:hover:bg-bg-hover [@media(hover:hover)]:hover:text-content-primary"
        >
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-dashed border-stroke-default text-content-tertiary">
            +
          </span>
          Invite someone new…
        </button>
      )}
      {inviteError ? (
        <p role="alert" className="mt-1 px-1 text-xs text-status-error">
          {inviteError}
        </p>
      ) : !inviteUrl && inviteMessage ? (
        <p className="mt-1 px-1 text-xs text-content-secondary">{inviteMessage}</p>
      ) : null}
    </div>
  );

  const confirmDelete = () => {
    if (window.confirm('Delete this activity? This cannot be undone.')) {
      void onDeleteTask();
    }
  };

  // ── On a computer (#1251, founder-approved mock docs/mocks/task-modal-desktop):
  // two columns. What the task is and what to do on the left; its settings,
  // each with a label, on the right; and a banner that answers "what do I do
  // about this now?" at the top. The phone keeps the single column below.
  if (isDesktop && (task || isLoading)) {
    if (!task) {
      // Mirrors the desktop layout: top bar, title, two notes lines, and the
      // right column's labelled fields.
      return (
        <section aria-label="Activity detail" aria-busy="true" className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-3 border-b border-stroke-subtle px-5 py-3.5">
            <div className="h-4 w-56 skeleton-shimmer" />
            <div className="ml-auto h-8 w-8 rounded-lg skeleton-shimmer" />
          </div>
          <div className="grid flex-1 grid-cols-[minmax(0,1fr)_280px]">
            <div className="space-y-6 border-r border-stroke-subtle px-7 py-6">
              <div className="flex items-center gap-3.5">
                <div className="h-[26px] w-[26px] shrink-0 rounded-full skeleton-shimmer" />
                <div className="h-8 w-2/3 skeleton-shimmer" />
              </div>
              <div className="space-y-2">
                <div className="h-4 w-24 skeleton-shimmer" />
                <div className="h-4 w-full skeleton-shimmer" />
                <div className="h-4 w-4/5 skeleton-shimmer" />
              </div>
            </div>
            <div className="space-y-4 bg-bg-base p-5">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={`task-field-${index}`} className="space-y-1.5">
                  <div className="h-3 w-12 skeleton-shimmer" />
                  <div className="h-9 w-full rounded-[10px] skeleton-shimmer" />
                </div>
              ))}
            </div>
          </div>
        </section>
      );
    }

    const isOpenWork = !isClosedStatus(task.status);
    const unmet = isOpenWork ? firstUnmetDependency(task.dependencies, prerequisites) : null;
    const blocked = unmet
      ? buildBlockedBanner(
          {
            title: unmet.title,
            dueDate: unmet.dueDate,
            assigneeName: unmet.assigneeName ?? null,
            assigneeUserId: unmet.assigneeUserId ?? null,
          },
          viewerUserId
        )
      : null;
    const late =
      !blocked && !isEventMilestone(task)
        ? buildLateBanner({
            dueDate: task.dueDate,
            status: task.status,
            completedAt: task.completedAt,
            compressedRunway: task.compressedRunway,
            releaseDate: releaseDateForPhase,
            releaseType,
          })
        : null;
    const dateOnly = isDateOnlyDue(task.dueDate);
    const dueWords = task.dueDate
      ? dateOnly
        ? formatDayInWords(task.dueDate)
        : `${formatDayInWords(task.dueDate)}, ${new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date(task.dueDate))}`
      : '';
    const lastChange = task.activity?.length
      ? [...task.activity].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
      : null;
    const provenance = buildProvenanceLine({
      fromPlan: Boolean(task.templateTaskId) || task.autoGenerated,
      releaseType: task.releaseId ? releaseType : null,
      lastChange,
    });
    const crumbTitle = releaseTitle ?? task.record?.title ?? null;
    const askUrgans = () => {
      useChappiStore
        .getState()
        .setInput(`Help me with "${task.title}"${releaseTitle ? ` on ${releaseTitle}` : ''}.`);
      // The pop-up had to close before leaving; the page simply navigates.
      if (!page) onBack();
      router.push(assistantHref(task.releaseId));
    };

    return (
      <section aria-label="Activity detail" className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-stroke-subtle bg-bg-surface px-5 py-3">
          {page ? <PageBackButton onBack={onBack} size="sm" /> : null}
          <p className="min-w-0 flex-1 truncate text-[13px] text-content-secondary">
            {crumbTitle ? (
              <>
                {artistName ? (
                  <>
                    {artistName}
                    <span aria-hidden="true" className="mx-1.5">
                      ›
                    </span>
                  </>
                ) : null}
                <span className="font-semibold text-content-primary">{crumbTitle}</span>
                <span aria-hidden="true" className="mx-1.5">
                  ›
                </span>
                {page ? task.title : 'Plan'}
              </>
            ) : page ? (
              task.title
            ) : (
              'Activity'
            )}
          </p>
          {page ? <PageStepper page={page} /> : null}
          {page ? (
            <button type="button" onClick={page.onCopyLink} className={DESKTOP_GHOST_BUTTON_CLASS} aria-live="polite">
              {page.linkCopied ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {page.linkCopied ? 'Copied' : 'Copy link'}
            </button>
          ) : null}
          {task.releaseId && !page ? (
            <Link
              href={`/dashboard?release=${encodeURIComponent(task.releaseId)}`}
              onClick={onBack}
              className={DESKTOP_GHOST_BUTTON_CLASS}
            >
              Open rollout
            </Link>
          ) : null}
          {task.releaseId ? (
            <button
              type="button"
              onClick={() => void onSavePatch({ planKey: task.planKey !== true })}
              aria-pressed={task.planKey === true}
              aria-label={task.planKey === true ? 'Remove from key activities' : 'Add to key activities'}
              title={task.planKey === true ? 'Remove from key activities' : 'Add to key activities'}
              className={`motion-focus motion-press grid h-8 w-8 place-items-center rounded-lg transition-colors [@media(hover:hover)]:hover:bg-bg-hover ${
                task.planKey === true ? 'text-brand' : 'text-content-secondary [@media(hover:hover)]:hover:text-content-primary'
              }`}
            >
              <Pin className={`pointer-events-none h-4 w-4 ${task.planKey === true ? 'fill-current' : ''}`} aria-hidden="true" />
            </button>
          ) : null}
          <DesktopMoreMenu onDelete={confirmDelete} />
          {page ? null : (
            <button
              type="button"
              onClick={onBack}
              aria-label="Close activity"
              title="Close"
              className="motion-focus motion-press grid h-8 w-8 place-items-center rounded-lg text-content-secondary transition-colors [@media(hover:hover)]:hover:bg-bg-hover [@media(hover:hover)]:hover:text-content-primary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="grid flex-1 grid-cols-[minmax(0,1fr)_280px]">
          <div className="min-w-0 border-r border-stroke-subtle px-7 pb-7 pt-6">
            {error ? (
              <div role="alert" className="mb-4 rounded-xl border border-status-error/30 bg-status-error/10 px-4 py-3 text-sm text-status-error">
                {error}
              </div>
            ) : null}
            <div className="flex items-start gap-3.5">
              <TaskCompletionCheckbox
                taskId={task.id}
                status={task.status}
                taskTitle={task.title}
                onToggle={() => onSavePatch({ status: task.status === 'done' ? 'todo' : 'done' })}
                className="mt-1.5"
              />
              <textarea
                ref={titleRef}
                rows={1}
                value={title}
                onChange={(event) => setTitle(event.target.value.replace(/\n/g, ' '))}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    event.currentTarget.blur();
                  }
                }}
                onBlur={() => {
                  if (title.trim() && title.trim() !== task.title) {
                    void onSavePatch({ title: title.trim() });
                  }
                }}
                aria-label="Title"
                placeholder="Activity title"
                className="motion-focus min-w-0 flex-1 resize-none overflow-hidden border-b border-transparent bg-transparent pb-1 font-display text-[28px] font-normal leading-[34px] text-content-primary outline-none transition-colors placeholder:text-content-tertiary focus:border-stroke-strong"
              />
            </div>

            {blocked ? <DesktopBanner tone="waiting" title={blocked.title} body={blocked.body} /> : null}
            {late ? (
              <DesktopBanner tone="late" title={late.title} body={late.body}>
                <button
                  type="button"
                  onClick={() => void onSavePatch({ dueDate: moveToThisWeekDate() })}
                  className={DESKTOP_GHOST_BUTTON_CLASS}
                >
                  Move to this week
                </button>
                <button
                  type="button"
                  onClick={() => void onSavePatch({ status: 'done' })}
                  className={DESKTOP_DARK_BUTTON_CLASS}
                >
                  Mark done
                </button>
              </DesktopBanner>
            ) : null}
            {statusBlockerMessage ? (
              <p role="alert" className="mt-3 rounded-lg border border-status-warning/35 bg-status-warning/10 px-3 py-2 text-xs text-status-warning">
                {statusBlockerMessage}
              </p>
            ) : null}

            <section className="mt-6">
              <label htmlFor={`task-notes-${task.id}`} className="block text-[13px] font-semibold text-content-secondary">
                What to do
              </label>
              <textarea
                id={`task-notes-${task.id}`}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                onBlur={() => {
                  if ((task.description || '') !== description) {
                    void onSavePatch({ description: description || null });
                  }
                }}
                rows={4}
                className="motion-focus -mx-2 mt-1 min-h-[96px] w-[calc(100%+1rem)] resize-y rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-[15px] leading-6 text-content-primary transition-colors placeholder:text-content-tertiary [@media(hover:hover)]:hover:border-stroke-default focus:border-brand focus:bg-bg-elevated"
                placeholder="Add notes, context or links."
              />
            </section>

            {isEditorialPitchTask(task.templateTaskId) && showEditorialPitch(releaseDateForPhase) ? (
              <div className="mt-6">
                <EditorialPitchPanel key={task.id} taskId={task.id} releaseId={task.releaseId ?? null} />
              </div>
            ) : null}
            {task.releaseId && isSmartLinkTask(task) ? (
              <div className="mt-6">
                <SmartLinkTaskPanel key={task.id} releaseId={task.releaseId} />
              </div>
            ) : null}

            <DesktopLinkedTasks
              heading="Needs first"
              ids={task.dependencies}
              tasks={prerequisites}
              onOpen={onOpenPrerequisite}
            />
            <DesktopLinkedTasks
              heading="Waiting on this"
              ids={dependents.map((dependent) => dependent.id)}
              tasks={dependents}
              onOpen={onOpenPrerequisite}
            />

            <FindSomeoneRow
              taskId={task.id}
              releaseId={task.releaseId ?? null}
              templateTaskId={task.templateTaskId}
              status={task.status}
              variant="card"
            />

            {TASK_OUTCOMES_ENABLED && task.outcome ? (
              <section className="mt-6 rounded-xl border border-stroke-default p-4">
                <h3 className="text-[13px] font-semibold text-content-secondary">How it went</h3>
                <p className="mt-1 text-sm font-semibold text-content-primary">{TASK_OUTCOME_LABELS[task.outcome.outcome]}</p>
                <p className="mt-1 text-sm text-content-secondary">{task.outcome.summary}</p>
                {task.outcome.note ? (
                  <p className="mt-2 whitespace-pre-wrap text-sm text-content-secondary">{task.outcome.note}</p>
                ) : null}
              </section>
            ) : null}
          </div>

          <aside className="min-w-0 bg-bg-base p-5">
            <DesktopField label="Status" htmlFor={`task-status-${task.id}`}>
              <span className="relative block">
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute left-3 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full ${
                    STATUS_DOT_CLASS[task.status] ?? 'bg-content-tertiary'
                  }`}
                />
                <select
                  id={`task-status-${task.id}`}
                  value={task.status}
                  onChange={(event) => void onSavePatch({ status: event.target.value as TaskStatus })}
                  className={`${DESKTOP_CONTROL_CLASS} pl-7 pr-8`}
                >
                  {selectableTaskStatuses(task.status).map((status) => (
                    <option key={status} value={status} className="bg-bg-elevated text-content-primary">
                      {sentenceCase(getTaskStatusLabel(status))}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-content-tertiary" aria-hidden="true" />
              </span>
            </DesktopField>

            <DesktopField label="Who">
              <TaskMemberSelect
                density="compact"
                triggerClassName={`${DESKTOP_CONTROL_CLASS} flex items-center gap-2 text-left`}
                members={members}
                selectedMember={selectedAssignee}
                isLoading={isLoadingMembers}
                selectedLabel={chase.person ? `${chase.person.name} · WhatsApp` : null}
                onSelectMember={(member) => {
                  setSelectedAssignee(member);
                  if (chase.person) void chase.takeBack();
                  void onSavePatch({ assignedToUserId: member?.userId || null });
                }}
                footer={inviteFooter}
              />
              <TaskChaseTrail person={chase.person} trail={chase.trail} />
            </DesktopField>

            <TaskPersonSelect
              taskId={task.id}
              rowClassName="group flex items-center gap-2 border-t border-stroke-subtle py-2.5"
              iconClassName="h-4 w-4 shrink-0 text-content-tertiary"
              fieldClassName="min-w-0 flex-1"
              controlClassName={DESKTOP_CONTROL_CLASS}
            />

            <DesktopField label="Due" htmlFor={`task-due-${task.id}`}>
              {/* The date reads in words ("Wed 16 Sep"); the native picker
                  sits over it, unseen, and opens on click. */}
              <span className="relative block rounded-[10px] focus-within:ring-2 focus-within:ring-brand/40">
                <span
                  aria-hidden="true"
                  className={`${DESKTOP_CONTROL_CLASS} pointer-events-none flex items-center ${
                    late ? 'text-status-error' : dueWords ? '' : 'text-content-tertiary'
                  }`}
                >
                  {dueWords || 'No due date'}
                  <ChevronDown className="ml-auto h-4 w-4 text-content-tertiary" aria-hidden="true" />
                </span>
                <input
                  id={`task-due-${task.id}`}
                  type={dateOnly || !task.dueDate ? 'date' : 'datetime-local'}
                  value={dateOnly || !task.dueDate ? dueDateOnlyValue(task.dueDate) : dueDateTimeLocalValue(task.dueDate)}
                  onChange={(event) => void onSavePatch({ dueDate: event.target.value || null })}
                  onClick={(event) => {
                    try {
                      event.currentTarget.showPicker?.();
                    } catch {
                      // Some browsers refuse showPicker; the field still takes typing.
                    }
                  }}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </span>
            </DesktopField>

            {task.releaseId ? (
              <DesktopField
                label="Phase"
                htmlFor={`task-phase-${task.id}`}
                hint={!task.phase && datePhase && releaseDateForPhase ? 'Set by its date. Change it to pin it.' : undefined}
              >
                <span className="relative block">
                  <select
                    id={`task-phase-${task.id}`}
                    value={task.phase ?? ''}
                    onChange={(event) => {
                      const value = event.target.value;
                      void onSavePatch({ phase: isRolloutPhase(value) ? value : null });
                    }}
                    className={`${DESKTOP_CONTROL_CLASS} pr-8`}
                  >
                    <option value="" className="bg-bg-elevated text-content-primary">
                      {task.phase
                        ? 'Follow its date'
                        : datePhase && releaseDateForPhase
                          ? ROLLOUT_PHASE_LABELS[datePhase]
                          : 'From its date'}
                    </option>
                    {ROLLOUT_PHASE_ORDER.map((phase) => (
                      <option key={phase} value={phase} className="bg-bg-elevated text-content-primary">
                        {ROLLOUT_PHASE_LABELS[phase]}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-content-tertiary" aria-hidden="true" />
                </span>
              </DesktopField>
            ) : null}

            <BriefToggleRow taskId={task.id} releaseId={task.releaseId ?? null} onBrief={task.onBrief} variant="field" />

            {CHAPPI_ENABLED ? (
              <button
                type="button"
                onClick={askUrgans}
                className="motion-focus motion-press mt-3.5 flex h-[38px] w-full items-center justify-center gap-2 rounded-full border border-stroke-strong text-[13px] font-semibold text-content-primary transition-colors [@media(hover:hover)]:hover:bg-bg-hover"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Ask AI about this
              </button>
            ) : null}

            {provenance ? <p className="mt-4 text-xs leading-[18px] text-content-tertiary">{provenance}</p> : null}
          </aside>
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Activity detail" className="flex min-w-0 flex-1 flex-col">
      {/* Icon-only action bar (2026-09-05, founder call: emulate Google
          Calendar's event pop-up). Delete moved up here from a full-width red
          button at the bottom — it keeps its confirm, it just stopped being
          the loudest thing on screen. The status / release / due facts that
          used to sit here moved BELOW the title, so the pop-up now leads with
          the name of the thing rather than with its metadata. */}
      {/* Sticky, opaque and above the body (2026-10-11): on a phone the pop-up
          is a bottom sheet whose body scrolls, and the close button used to
          scroll away with it or sit under whatever scrolled past. Both buttons
          are 44px, the house minimum; Close was 32px and dead-clicked on a
          phone in a first-session replay. */}
      {/* -top-5 / sm:-top-6, not top-0 (2026-10-11): browsers stick an element
          at the scroll body's PADDING edge, so top-0 held this bar 24px down
          and it sat over the title and its checkbox. The negative top matches
          the body's p-5 / sm:p-6 so the bar sits flush at the very top. */}
      <div className="sticky -top-5 z-10 -mx-5 -mt-5 mb-1 flex items-center justify-end gap-1 bg-bg-surface px-3 py-1.5 sm:-top-6 sm:-mx-6 sm:-mt-6 sm:px-4">
        {page ? (
          <>
            <PageBackButton onBack={onBack} size="lg" />
            <span className="flex-1" />
            {task ? (
              <button
                type="button"
                onClick={page.onCopyLink}
                aria-label={page.linkCopied ? 'Link copied' : 'Copy link'}
                title={page.linkCopied ? 'Link copied' : 'Copy link'}
                className="motion-focus motion-press grid h-11 w-11 shrink-0 touch-manipulation place-items-center rounded-lg border border-transparent text-content-tertiary transition-colors [@media(hover:hover)]:hover:bg-bg-hover [@media(hover:hover)]:hover:text-content-primary"
              >
                {page.linkCopied ? (
                  <Check className="pointer-events-none h-4 w-4 text-brand" aria-hidden="true" />
                ) : (
                  <Link2 className="pointer-events-none h-4 w-4" aria-hidden="true" />
                )}
              </button>
            ) : null}
          </>
        ) : null}
        {task?.releaseId ? (
          // Promote a tucked-away activity onto the plan's short list, or send
          // one back behind "Show all" (URG-258). An icon beside Delete, like
          // Delete itself, so the pop-up gains no new line of copy.
          <button
            type="button"
            onClick={() => void onSavePatch({ planKey: task.planKey !== true })}
            aria-pressed={task.planKey === true}
            aria-label={task.planKey === true ? 'Remove from key activities' : 'Add to key activities'}
            title={task.planKey === true ? 'Remove from key activities' : 'Add to key activities'}
            className={`motion-focus motion-press grid h-11 w-11 shrink-0 touch-manipulation place-items-center rounded-lg border border-transparent transition-colors [@media(hover:hover)]:hover:bg-bg-hover ${
              task.planKey === true ? 'text-brand' : 'text-content-tertiary [@media(hover:hover)]:hover:text-content-primary'
            }`}
          >
            <Pin
              className={`pointer-events-none h-4 w-4 ${task.planKey === true ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
          </button>
        ) : null}

        {task ? (
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Delete this activity? This cannot be undone.')) {
                void onDeleteTask();
              }
            }}
            aria-label="Delete activity"
            title="Delete activity"
            className="motion-focus motion-press grid h-11 w-11 shrink-0 touch-manipulation place-items-center rounded-lg border border-transparent text-content-tertiary transition-colors [@media(hover:hover)]:hover:bg-status-error/10 [@media(hover:hover)]:hover:text-status-error"
          >
            <Trash2 className="pointer-events-none h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}

        {page ? null : (
          <button
            type="button"
            onClick={onBack}
            aria-label="Close activity"
            title="Close"
            className="motion-focus motion-press grid h-11 w-11 shrink-0 touch-manipulation place-items-center rounded-lg border border-transparent text-content-tertiary transition-colors [@media(hover:hover)]:hover:border-stroke-default [@media(hover:hover)]:hover:bg-bg-hover [@media(hover:hover)]:hover:text-content-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {error && !task ? (
        <div role="alert" className="rounded-[24px] border border-status-error/30 bg-status-error/10 px-4 py-4 text-sm text-status-error">
          {error}
        </div>
      ) : task ? (
        <div className="flex min-h-0 flex-1 flex-col gap-6">
          {/* The golden split: the fields take 1.618 parts of the height and
              the chat 1 (flex-basis 0, so the ratio is of the whole card, not
              of the leftover). The fields never go below their content, so a
              tall activity pushes the chat down rather than overlapping it. */}
          <div className="flex flex-[1.618_1_0%] flex-col gap-6">
          {/* Mutation failures (comment save/edit/delete, attachment
              upload/delete, patch refetch) land in the same `error` channel —
              without this in-body banner they were invisible whenever a task
              was open, which is every time those buttons exist. */}
          {error ? (
            <div
              role="alert"
              className="rounded-[18px] border border-status-error/30 bg-status-error/10 px-4 py-3 text-sm text-status-error"
            >
              {error}
            </div>
          ) : null}
          {/* Title and subtitle are ONE child of the space-y-6 stack: as
              siblings the stack would put 24px between a heading and its own
              subtitle. */}
          <div>
            {/* Title — the page heading, not a boxed form field. Borderless
                until focus; blur saves, same as before. The completion
                checkbox sits to its left, mirroring the row layout
                ([checkbox] [title]) from TaskRow. */}
            {/* items-start (not center) + a small top offset on the checkbox:
                a long title wraps to multiple lines on narrow screens, and the
                checkbox should hold the first line, not float mid-block. */}
            <div className="flex items-start gap-3">
              <TaskCompletionCheckbox
                taskId={task.id}
                status={task.status}
                taskTitle={task.title}
                onToggle={() =>
                  onSavePatch({ status: task.status === 'done' ? 'todo' : 'done' })
                }
                className="mt-0.5 sm:mt-1"
              />
              {/* A textarea, not an input: single-line inputs CROP long titles
                  on mobile. rows=1 + the auto-grow effect above keep it looking
                  like a heading while letting the text fold onto more lines.
                  Enter commits (blur-saves) instead of inserting a newline —
                  titles are one logical line that merely wraps visually. */}
              <textarea
                ref={titleRef}
                rows={1}
                value={title}
                onChange={(event) => setTitle(event.target.value.replace(/\n/g, ' '))}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    event.currentTarget.blur();
                  }
                }}
                onBlur={() => {
                  if (title.trim() && title.trim() !== task.title) {
                    void onSavePatch({ title: title.trim() });
                  }
                }}
                aria-label="Title"
                placeholder="Activity title"
                className="motion-focus min-w-0 flex-1 resize-none overflow-hidden border-b border-transparent bg-transparent pb-1 font-display text-xl font-semibold leading-snug text-content-primary outline-none transition-colors placeholder:text-content-tertiary focus:border-stroke-strong sm:text-2xl"
              />
            </div>

            {/* One quiet line under the title, holding the facts that used to
                sit as pills ABOVE it. pl-9 lines it up with the title text, past
                the completion circle (h-6 + gap-3). */}
            {subtitleSegments.length > 0 ? (
              <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 pl-9 text-sm text-content-secondary">
                {subtitleSegments.map((segment, index) => (
                  <Fragment key={`${segment.text}-${index}`}>
                    {index > 0 ? (
                      <span aria-hidden="true" className="text-content-quaternary">
                        ·
                      </span>
                    ) : null}
                    <span
                      className={
                        segment.tone === 'overdue' ? 'font-semibold text-status-error' : undefined
                      }
                    >
                      {segment.text}
                    </span>
                  </Fragment>
                ))}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label className={DETAIL_ROW_CLASS}>
              <CircleDot className={DETAIL_ICON_CLASS} aria-hidden="true" />
              <span className="sr-only">Status</span>
              <span className={`relative ${DETAIL_FIELD_CLASS}`}>
                <select
                  value={task.status}
                  onChange={(event) => void onSavePatch({ status: event.target.value as TaskStatus })}
                  className={`${PROPERTY_CONTROL_CLASS} pr-8`}
                >
                  {selectableTaskStatuses(task.status).map((status) => (
                    <option key={status} value={status} className="bg-bg-elevated text-content-primary">
                      {getTaskStatusLabel(status)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-content-tertiary opacity-0 transition-opacity [@media(hover:hover)]:group-hover:opacity-100 group-focus-within:opacity-100" aria-hidden="true" />
              </span>
            </label>
            {statusBlockerMessage ? (
              <p
                role="alert"
                className="ml-7 rounded-lg border border-status-warning/35 bg-status-warning/10 px-3 py-2 text-xs text-status-warning"
              >
                {statusBlockerMessage}
              </p>
            ) : null}

            {/* The icon is the label now; the picker keeps its own aria-label
                for the trigger's accessible name. Its menu carries the invite
                form in a footer — see inviteFooter above. */}
            <div className={DETAIL_ROW_CLASS}>
              <UserCircle2 className={DETAIL_ICON_CLASS} aria-hidden="true" />
              <div className={DETAIL_FIELD_CLASS}>
                <TaskMemberSelect
                  density="compact"
                  members={members}
                  selectedMember={selectedAssignee}
                  isLoading={isLoadingMembers}
                  selectedLabel={chase.person ? `${chase.person.name} · WhatsApp` : null}
                  onSelectMember={(member) => {
                    setSelectedAssignee(member);
                    if (chase.person) void chase.takeBack();
                    void onSavePatch({ assignedToUserId: member?.userId || null });
                  }}
                  footer={inviteFooter}
                />
              </div>
            </div>
            <TaskChaseTrail person={chase.person} trail={chase.trail} />

            {/* Who did the work, from My People (Vouch, slice 1). Renders
                nothing when the feature is off or the team has no people. */}
            <TaskPersonSelect
              taskId={task.id}
              rowClassName={DETAIL_ROW_CLASS}
              iconClassName={DETAIL_ICON_CLASS}
              fieldClassName={DETAIL_FIELD_CLASS}
              controlClassName={PROPERTY_CONTROL_CLASS}
            />

            {/* The date input hides its own picker indicator until the row is
                approached, so the value reads as plain text at rest. */}
            <label className={DETAIL_ROW_CLASS}>
              <CalendarDays className={DETAIL_ICON_CLASS} aria-hidden="true" />
              <span className="sr-only">Due date</span>
              <input
                type={isDateOnlyDue(task.dueDate) ? 'date' : 'datetime-local'}
                value={
                  isDateOnlyDue(task.dueDate) ? dueDateOnlyValue(task.dueDate) : dueDateTimeLocalValue(task.dueDate)
                }
                onChange={(event) => void onSavePatch({ dueDate: event.target.value || null })}
                className={`${PROPERTY_CONTROL_CLASS} ${DETAIL_FIELD_CLASS} [&::-webkit-calendar-picker-indicator]:opacity-0 [@media(hover:hover)]:group-hover:[&::-webkit-calendar-picker-indicator]:opacity-100 group-focus-within:[&::-webkit-calendar-picker-indicator]:opacity-100`}
              />
            </label>
            {/* Phase (URG-292). Only on a rollout's activity: a phase is
                relative to a release day. "From its date" stores nothing, so
                the activity moves phase when its date does. */}
            {task.releaseId ? (
              <label className={DETAIL_ROW_CLASS}>
                <Layers className={DETAIL_ICON_CLASS} aria-hidden="true" />
                <span className="sr-only">Phase</span>
                <span className={`relative ${DETAIL_FIELD_CLASS}`}>
                  <select
                    value={task.phase ?? ''}
                    onChange={(event) => {
                      const value = event.target.value;
                      void onSavePatch({ phase: isRolloutPhase(value) ? value : null });
                    }}
                    className={`${PROPERTY_CONTROL_CLASS} pr-8`}
                  >
                    <option value="" className="bg-bg-elevated text-content-primary">
                      {datePhase && releaseDateForPhase
                        ? `${ROLLOUT_PHASE_LABELS[datePhase]} (from its date)`
                        : 'Phase from its date'}
                    </option>
                    {ROLLOUT_PHASE_ORDER.map((phase) => (
                      <option key={phase} value={phase} className="bg-bg-elevated text-content-primary">
                        {ROLLOUT_PHASE_LABELS[phase]}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-content-tertiary opacity-0 transition-opacity [@media(hover:hover)]:group-hover:opacity-100 group-focus-within:opacity-100" aria-hidden="true" />
                </span>
              </label>
            ) : null}
          </div>

          {/* "Find someone" for an open activity that needs a person
              (directory spec, From profile to working together). Renders
              nothing unless the playbook step names a job and the feature is
              on, so most activities are untouched. */}
          <FindSomeoneRow
            taskId={task.id}
            releaseId={task.releaseId ?? null}
            templateTaskId={task.templateTaskId}
            status={task.status}
            rowClassName={DETAIL_ROW_CLASS}
            iconClassName={DETAIL_ICON_CLASS}
          />

          {/* What we're making on the brief (#897 phase 3). */}
          <BriefToggleRow
            taskId={task.id}
            releaseId={task.releaseId ?? null}
            onBrief={task.onBrief}
            rowClassName={DETAIL_ROW_CLASS}
            iconClassName={DETAIL_ICON_CLASS}
          />

          <TaskDependenciesSection
            dependencyIds={task.dependencies}
            prerequisites={prerequisites}
            onOpenPrerequisite={onOpenPrerequisite}
            taskStatus={task.status}
          />

          {/* The Spotify editorial pitch's form fields (2026-10-09). Only on that
              one task, between what it waits on and the free-text notes. */}
          {isEditorialPitchTask(task.templateTaskId) && showEditorialPitch(releaseDateForPhase) ? (
            <EditorialPitchPanel key={task.id} taskId={task.id} releaseId={task.releaseId ?? null} />
          ) : null}

          {/* The smart link task opens the link itself (#850, 2026-10-29). */}
          {task.releaseId && isSmartLinkTask(task) ? <SmartLinkTaskPanel key={task.id} releaseId={task.releaseId} /> : null}

          {/* Notes stay out of the way until they exist (2026-09-05). This was
              a 120px box that rendered even when empty, which is most of the
              time; Depends-on already hid itself when empty and this now
              matches. autoFocus is keyed on notesOpen so it fires only when the
              user asked for the field, never on an activity that already has
              notes. */}
          {/* 2026-10-26: the notes field is always on screen and soaks up the
              spare height in the fields half, instead of hiding behind "Add
              notes" and leaving a gap. */}
          <label className="flex min-h-[76px] flex-1 gap-3">
            <AlignLeft className={`${DETAIL_ICON_CLASS} mt-2.5`} aria-hidden="true" />
            <span className="sr-only">Notes</span>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              onBlur={() => {
                if ((task.description || '') !== description) {
                  void onSavePatch({ description: description || null });
                }
              }}
              className="motion-focus h-full min-h-[76px] w-full resize-none rounded-lg border border-transparent bg-transparent px-2 py-2 text-sm leading-relaxed text-content-primary transition-colors placeholder:text-content-tertiary [@media(hover:hover)]:hover:border-stroke-default focus:border-brand focus:bg-bg-elevated"
              placeholder="Add notes, context, links, or markdown-style bullets."
            />
          </label>

          {/* The task's chat thread (Release & Task Chat, Phase 1). Scoped to
              the assignee, the creator, and workspace owners/admins by
              default — narrower than general task visibility, see
              hasTaskThreadAccess in lib/tasks-server.ts. task.canComment is
              the server's own answer to that check, so this never has to
              re-derive it client-side; a viewer without thread access simply
              sees no composer here (comments always arrive empty for them
              too, so the section still renders, just with nothing to post
              into). */}
          </div>

          {/* Collapsible: folded, it is one line and the fields get the whole
              card; open, it is the lower 1 part of the 1.618 : 1 split and only
              its message list scrolls. */}
          {TASK_CHAT_ENABLED ? (
          <section
            className={`flex min-h-0 flex-col rounded-[24px] border border-stroke-default bg-bg-elevated/50 ${
              chatOpen ? 'flex-[1_1_0%] p-4' : 'shrink-0 px-4 py-1'
            }`}
          >
            <button
              type="button"
              onClick={toggleChat}
              aria-expanded={chatOpen}
              className="motion-focus flex min-h-11 w-full shrink-0 items-center justify-between gap-2 text-left"
            >
              <h3 className="text-sm font-semibold text-content-primary">
                Chat
                {task.comments.length > 0 ? (
                  <span className="ml-2 font-normal text-content-tertiary">{task.comments.length}</span>
                ) : null}
              </h3>
              <ChevronDown
                className={`h-4 w-4 text-content-tertiary transition-transform ${chatOpen ? '' : '-rotate-90'}`}
                aria-hidden="true"
              />
            </button>
            {chatOpen ? (
              <>
                <div className="mt-2 min-h-[5rem] flex-1 overflow-y-auto overscroll-contain">
                  <ThreadMessageList
                    messages={task.comments.map(
                      (comment): ThreadMessage => ({
                        id: comment.id,
                        userId: comment.userId,
                        content: comment.content,
                        createdAt: comment.createdAt,
                        editedAt: comment.editedAt,
                        authorName: comment.authorName,
                        authorEmail: comment.authorEmail,
                        authorInitials: comment.authorInitials,
                        isOwnMessage: comment.isOwnComment,
                      })
                    )}
                    isLoading={false}
                    loadError=""
                    onRetry={() => {}}
                    onEdit={onEditComment}
                    onDelete={onDeleteComment}
                    emptyTitle="No messages yet. Say hi to the team below."
                    emptyBody={
                      task.canComment
                        ? 'Coordinate on this activity right here.'
                        : 'Only the assignee and your team’s managers can post here.'
                    }
                  />
                </div>
                {task.canComment ? (
                  <div className="shrink-0">
                    <ThreadComposer onSend={onSendComment} placeholder="Message about this activity…" />
                  </div>
                ) : null}
              </>
            ) : null}
          </section>
          ) : null}

          {/* How the last completion went, captured by the check-in sheet.
              Read-only and kept even after a reopen: it is the record of
              that completion, not a live property of the task. */}
          {TASK_OUTCOMES_ENABLED && task.outcome ? (
            <section className="rounded-[24px] border border-stroke-default bg-bg-elevated/50 p-4">
              <h3 className="text-sm font-semibold text-content-primary">Outcome</h3>
              <p className="mt-2 text-sm font-semibold text-content-primary">
                {TASK_OUTCOME_LABELS[task.outcome.outcome]}
              </p>
              <p className="mt-1 text-sm text-content-secondary">{task.outcome.summary}</p>
              {task.outcome.note ? (
                <p className="mt-3 whitespace-pre-wrap text-sm text-content-secondary">{task.outcome.note}</p>
              ) : null}
              {task.outcome.aiFollowupQuestion && task.outcome.aiFollowupAnswer ? (
                <div className="mt-3 border-t border-stroke-subtle pt-3">
                  <p className="text-sm font-medium text-content-primary">{task.outcome.aiFollowupQuestion}</p>
                  <p className="mt-1 text-sm text-content-secondary">{task.outcome.aiFollowupAnswer}</p>
                </div>
              ) : null}
            </section>
          ) : null}

          {TASK_ATTACHMENTS_ENABLED ? (
            <section className="rounded-[24px] border border-stroke-default bg-bg-elevated/50 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-content-primary">Attachments</h3>
                  <p className="mt-1 text-xs text-content-secondary">Upload files for briefs, decks, or assets.</p>
                </div>
                <label className="inline-flex min-h-10 items-center rounded-[16px] bg-brand px-3 py-2 text-sm font-semibold text-content-inverse [@media(hover:hover)]:hover:bg-brand-hover">
                  <input
                    type="file"
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) {
                        void onUploadAttachment(file);
                      }
                      event.currentTarget.value = '';
                    }}
                  />
                  {isUploadingAttachment ? 'Uploading...' : 'Attach file'}
                </label>
              </div>

              <div className="mt-4 space-y-2">
                {task.attachments.length === 0 ? (
                  isLoading ? (
                    <SkeletonBlock className="h-10 w-full rounded-[18px]" />
                  ) : (
                    <p className="text-sm text-content-secondary">No files yet.</p>
                  )
                ) : (
                  task.attachments.map((attachment) => (
                    <div
                      key={attachment.id}
                      className="flex items-center justify-between gap-3 rounded-[18px] border border-stroke-subtle bg-bg-surface px-3 py-3"
                    >
                      <a
                        href={attachment.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="min-w-0 flex-1 text-left"
                        onClick={(event) => {
                          // A remote-file target="_blank" anchor commonly opens
                          // blank inside the app webview — hand it to the
                          // system browser instead when running natively.
                          if (isNativePlatform()) {
                            event.preventDefault();
                            void openExternalUrl(attachment.fileUrl);
                          }
                        }}
                      >
                        <p className="truncate text-sm font-semibold text-content-primary">{attachment.fileName}</p>
                        <p className="mt-1 text-xs text-content-secondary">
                          {formatFileSize(attachment.fileSize)}
                        </p>
                      </a>
                      <button
                        type="button"
                        onClick={() => void onDeleteAttachment(attachment.id)}
                        className="rounded-full border border-stroke-default px-3 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-content-secondary [@media(hover:hover)]:hover:bg-bg-hover [@media(hover:hover)]:hover:text-content-primary"
                      >
                        Remove
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>
          ) : null}

          {/* Delete moved into the header icon bar on 2026-09-05. */}
        </div>
      ) : isLoading ? (
        // Mirrors the loaded pop-up's real layout — checkbox+title row, the
        // subtitle line, three icon rows, then the notes affordance — so
        // content lands where the skeleton stood instead of reflowing (same
        // convention as the page skeletons).
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <div className="h-5 w-5 shrink-0 rounded-full skeleton-shimmer" />
            <div className="h-7 w-2/3 skeleton-shimmer" />
          </div>
          <div className="ml-9 h-4 w-1/2 skeleton-shimmer" />
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={`task-prop-${index}`} className="flex items-center gap-3">
                <div className="h-4 w-4 shrink-0 rounded skeleton-shimmer" />
                <div className="h-6 w-full max-w-[220px] skeleton-shimmer" />
              </div>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <div className="h-4 w-4 shrink-0 rounded skeleton-shimmer" />
            <div className="h-5 w-24 skeleton-shimmer" />
          </div>
        </div>
      ) : (
        <p className="text-sm text-content-secondary">Select an activity to inspect the full context.</p>
      )}
    </section>
  );
}

/** The activity page's way back to the list (#1446); replaces the pop-up's X. */
function PageBackButton({ onBack, size }: { onBack: () => void; size: 'sm' | 'lg' }) {
  return (
    <button
      type="button"
      onClick={onBack}
      aria-label="Back"
      title="Back (Esc)"
      className={`motion-focus motion-press grid shrink-0 touch-manipulation place-items-center rounded-lg text-content-secondary transition-colors [@media(hover:hover)]:hover:bg-bg-hover [@media(hover:hover)]:hover:text-content-primary ${
        size === 'lg' ? 'h-11 w-11' : 'h-8 w-8'
      }`}
    >
      <ChevronLeft className="pointer-events-none h-4 w-4" aria-hidden="true" />
    </button>
  );
}

/** "7 / 63" plus the step arrows, on the page only. Hidden with nothing to step to. */
function PageStepper({ page }: { page: ActivityPageNav }) {
  const step = page.step;
  if (!step) return null;
  const arrowClass =
    'motion-focus motion-press grid h-8 w-8 place-items-center rounded-lg text-content-secondary transition-colors disabled:opacity-40 [@media(hover:hover)]:enabled:hover:bg-bg-hover [@media(hover:hover)]:enabled:hover:text-content-primary';
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <span className="mr-1 font-mono text-[13px] tabular-nums text-content-tertiary">
        {step.position} / {step.total}
      </span>
      <button
        type="button"
        onClick={() => step.nextId && page.onStep(step.nextId)}
        disabled={!step.nextId}
        aria-label="Next activity"
        title="Next activity (J)"
        className={arrowClass}
      >
        <ChevronDown className="pointer-events-none h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => step.previousId && page.onStep(step.previousId)}
        disabled={!step.previousId}
        aria-label="Previous activity"
        title="Previous activity (K)"
        className={arrowClass}
      >
        <ChevronUp className="pointer-events-none h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
