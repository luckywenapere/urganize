'use client';

/**
 * What Continue on the path opens (#1614 step 3, plan
 * docs/notes/2026-12-18-first-rollout-path-plan.md, mock docs/mocks/home-with-path
 * screens 2 and 5). One bottom sheet per step: pick a release day, invite one
 * person, or an activity. "Make the plan" opens the planner, the same as
 * everywhere else. Every sheet ends with "Or tell your assistant: ...", which
 * closes it and puts the cursor in the chat box.
 *
 * Saving goes through the paths the app already has: the release day through
 * scheduleRelease (the one write path for a date), an invite through
 * /api/workspace/members/invite or a link, a tick through the task store's
 * completeTask (the same as every list).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Copy, Mic, X } from '@/components/icons';
import { Button, buttonVariants } from '@/components/ui/button';
import { Sheet } from '@/components/records/RecordParts';
import { TaskCompletionCheckbox } from '@/components/tasks/TaskCompletionCheckbox';
import { TASKS_CHANGED_EVENT } from '@/components/tasks/TaskUIProvider';
import { getAccessToken } from '@/components/settings/getAccessToken';
import { activityPagePath } from '@/lib/activity-page';
import { markActed, markPlanStarted } from '@/lib/home/rollout-path-acted';
import { copyWhenReady } from '@/lib/copy-when-ready';
import { useAuthStore } from '@/lib/auth-store';
import { requestComposerFocus } from '@/lib/composer-focus';
import { scopedRolloutIntakePrefill } from '@/lib/planner-intake-steps';
import { releaseDayOptions } from '@/lib/release-this-song';
import { scheduleRelease } from '@/lib/schedule-release-client';
import {
  isBudgetActivity,
  monthGrid,
  parseNairaAmount,
  sayItLine,
  withBudgetNote,
  type PathSheet,
} from '@/lib/home/rollout-path-sheets';
import { pathDayLabel } from '@/lib/home/rollout-path-view';
import { isTaskClosed } from '@/types/tasks';
import { usePlannerStore } from '@/stores/usePlannerStore';
import { useReleaseStore } from '@/stores/useReleaseStore';
import { useTaskStore } from '@/stores/useTaskStore';

type Props = {
  sheet: Exclude<PathSheet, { kind: 'none' }>;
  /** True when the drop already has activities, so a new date only moves them. */
  hasPlan: boolean;
  /** YYYY-MM-DD in Lagos. */
  today: string;
  onClose: () => void;
  /** An invite went out, by email or a copied link. */
  onInvited?: () => void;
  /** "Not now" on the invite: the caller remembers it for the week. */
  onInviteSnooze?: () => void;
};

/** Opens the planner for a drop, with what the drop already knows. */
export function openPathPlanner(releaseId: string, releaseDate?: string): void {
  const release = useReleaseStore.getState().releases.find((entry) => entry.id === releaseId);
  const prefill = release ? scopedRolloutIntakePrefill(release) : {};
  markPlanStarted(releaseId);
  usePlannerStore.getState().openIntake({
    source: 'home_path',
    releaseId,
    prefill: { ...prefill, ...(releaseDate ? { releaseDate } : {}) },
  });
}

export function RolloutPathSheet({ sheet, hasPlan, today, onClose, onInvited, onInviteSnooze }: Props) {
  if (sheet.kind === 'planner') return <PlannerStep releaseId={sheet.releaseId} onClose={onClose} />;
  if (sheet.kind === 'date') {
    return <DateSheet releaseId={sheet.releaseId} hasPlan={hasPlan} today={today} onClose={onClose} />;
  }
  if (sheet.kind === 'invite') {
    return <InviteSheet releaseId={sheet.releaseId} onClose={onClose} onInvited={onInvited} onSnooze={onInviteSnooze} />;
  }
  return <ActivitySheet taskId={sheet.taskId} today={today} onClose={onClose} />;
}

/** "Make the plan": hands over to the planner, which draws its own screen. */
function PlannerStep({ releaseId, onClose }: { releaseId: string; onClose: () => void }) {
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    onClose();
    openPathPlanner(releaseId);
  }, [releaseId, onClose]);
  return null;
}

function SheetHead({ title, sub, onClose }: { title: string; sub?: string; onClose: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-[20px] font-semibold leading-7 text-content-primary">{title}</h2>
        {sub ? <p className="mt-0.5 text-[13px] leading-5 text-content-secondary">{sub}</p> : null}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="motion-focus -mr-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-content-secondary hover:bg-bg-hover"
      >
        <X className="h-[18px] w-[18px]" />
      </button>
    </div>
  );
}

/** "Or tell your assistant: ..." Closes the sheet and puts the cursor in the chat box. */
function SayIt({ words, onClose }: { words: string; onClose: () => void }) {
  return (
    <button
      type="button"
      onClick={() => {
        onClose();
        // After the sheet has gone, so its focus trap does not keep the cursor.
        window.setTimeout(requestComposerFocus, 0);
      }}
      className="motion-focus mt-3 flex w-full items-center gap-3 rounded-xl px-1 py-1.5 text-left"
    >
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-stroke-control text-content-primary">
        <Mic className="h-4 w-4" />
      </span>
      <span className="text-[13px] leading-5 text-content-secondary">
        Or tell your assistant: <span className="text-content-primary">{`\u201c${words}\u201d`}</span>
      </span>
    </button>
  );
}

function ErrorLine({ text }: { text: string }) {
  if (!text) return null;
  return (
    <p role="alert" className="mt-3 text-[13px] leading-5 text-status-error">
      {text}
    </p>
  );
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function DateSheet({ releaseId, hasPlan, today, onClose }: { releaseId: string; hasPlan: boolean; today: string; onClose: () => void }) {
  const options = useMemo(() => releaseDayOptions(today), [today]);
  const [day, setDay] = useState(options[0].date);
  const [month, setMonth] = useState(() => ({ year: Number(day.slice(0, 4)), month: Number(day.slice(5, 7)) - 1 }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const cells = useMemo(() => monthGrid(month.year, month.month), [month]);
  const suggested = new Set(options.map((option) => option.date));
  const thisMonth = { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) - 1 };
  const canGoBack = month.year > thisMonth.year || (month.year === thisMonth.year && month.month > thisMonth.month);

  const shift = (by: number) =>
    setMonth((current) => {
      const next = new Date(Date.UTC(current.year, current.month + by, 1));
      return { year: next.getUTCFullYear(), month: next.getUTCMonth() };
    });

  const pick = (next: string) => {
    setDay(next);
    setError('');
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setError('');
    markActed('tap');
    const outcome = await scheduleRelease(releaseId, { releaseDate: day });
    setSaving(false);
    if (outcome.kind !== 'saved') {
      setError(outcome.message);
      return;
    }
    onClose();
    // A drop waiting for a date gets its plan built by the save itself.
    if (!hasPlan && !outcome.planBuilt) openPathPlanner(releaseId, day);
  };

  return (
    <Sheet label="Pick a release day" onClose={onClose}>
      <SheetHead title="Pick a release day" sub="New music goes out on Fridays. Any day works." onClose={onClose} />
      <div className="mt-4 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Suggested Fridays">
        {options.map((option) => {
          const on = option.date === day;
          return (
            <button
              key={option.date}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => pick(option.date)}
              className={`motion-focus motion-press flex flex-col items-start rounded-xl border px-3 py-2.5 text-left transition-colors ${
                on ? 'border-brand bg-brand text-content-inverse' : 'border-stroke-control bg-bg-surface text-content-primary'
              }`}
            >
              <span className="text-[15px] font-semibold leading-5">
                {option.weekday} {option.day}
              </span>
              <span className={`text-[11px] leading-4 ${on ? 'text-content-inverse/80' : 'text-content-secondary'}`}>
                In {option.weeks} weeks
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-3 rounded-xl border border-stroke-default bg-bg-surface p-3">
        <div className="mb-2 flex items-center justify-between">
          <button
            type="button"
            onClick={() => shift(-1)}
            disabled={!canGoBack}
            aria-label="Last month"
            className="motion-focus grid h-11 w-11 place-items-center rounded-full text-content-secondary disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-[15px] font-semibold text-content-primary" aria-live="polite">
            {MONTH_NAMES[month.month]} {month.year}
          </span>
          <button
            type="button"
            onClick={() => shift(1)}
            aria-label="Next month"
            className="motion-focus grid h-11 w-11 place-items-center rounded-full text-content-secondary"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <div className="grid grid-cols-7" role="grid" aria-label={`${MONTH_NAMES[month.month]} ${month.year}`}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((letter, index) => (
            <span key={index} aria-hidden className="pb-1 text-center text-[11px] font-medium text-content-tertiary">
              {letter}
            </span>
          ))}
          {cells.map((cell, index) =>
            cell ? (
              <button
                key={cell}
                type="button"
                onClick={() => pick(cell)}
                disabled={cell <= today}
                aria-pressed={cell === day}
                aria-label={pathDayLabel(cell)}
                className="motion-focus flex h-10 flex-col items-center justify-center disabled:opacity-30"
              >
                <span
                  className={`grid h-8 w-8 place-items-center rounded-full text-[13px] tabular-nums ${
                    cell === day
                      ? 'bg-brand font-semibold text-content-inverse'
                      : suggested.has(cell)
                        ? 'font-semibold text-content-primary'
                        : 'text-content-primary'
                  }`}
                >
                  {Number(cell.slice(8, 10))}
                </span>
                {suggested.has(cell) && cell !== day ? <span aria-hidden className="-mt-1 h-1 w-1 rounded-full bg-content-primary" /> : null}
              </button>
            ) : (
              <span key={`pad-${index}`} aria-hidden />
            )
          )}
        </div>
      </div>
      <SayIt words={sayItLine({ kind: 'date', day: options[0].date })} onClose={onClose} />
      <ErrorLine text={error} />
      <Button onClick={() => void save()} disabled={saving} className="mt-4 h-12 w-full rounded-full text-[15px] font-semibold">
        {saving ? 'Saving...' : `${pathDayLabel(day)}: ${hasPlan ? 'set it' : 'make the plan'}`}
        {saving ? null : <ArrowRight />}
      </Button>
    </Sheet>
  );
}

function InviteSheet({
  releaseId,
  onClose,
  onInvited,
  onSnooze,
}: {
  releaseId: string;
  onClose: () => void;
  onInvited?: () => void;
  onSnooze?: () => void;
}) {
  const title = useReleaseStore((state) => state.releases.find((entry) => entry.id === releaseId)?.title ?? 'this drop');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState<'email' | 'link' | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const send = async () => {
    const address = email.trim();
    if (!address || busy) return;
    setBusy('email');
    setError('');
    markActed('tap');
    try {
      const token = await getAccessToken();
      if (!token) throw new Error('Sign in again.');
      const response = await fetch('/api/workspace/members/invite', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: address, role: 'team-member', releaseId }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(payload.error || `Could not invite ${address}.`);
      onInvited?.();
      onClose();
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : 'Could not send the invite.');
    } finally {
      setBusy(null);
    }
  };

  const makeLink = async (): Promise<string> => {
    const token = await getAccessToken();
    if (!token) throw new Error('Sign in again.');
    const response = await fetch('/api/workspace/invite-link', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ releaseId, label: `Join: ${title}`.slice(0, 60) }),
    });
    const payload = (await response.json().catch(() => ({}))) as { inviteUrl?: string; error?: string };
    if (!response.ok || !payload.inviteUrl) throw new Error(payload.error || 'Could not make a link.');
    return payload.inviteUrl;
  };

  const copyLink = async () => {
    if (busy) return;
    // The copy starts here, inside the tap, before anything is awaited:
    // iPhone Safari refuses a clipboard write that comes after a fetch.
    const copying = copyWhenReady(makeLink());
    markActed('tap');
    setBusy('link');
    setError('');
    try {
      await copying;
      setCopied(true);
      onInvited?.();
    } catch (linkError) {
      setError(linkError instanceof Error ? linkError.message : 'Could not make a link.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Sheet label="Invite one person" onClose={onClose}>
      <SheetHead title="Invite one person" sub={`They see ${title} and the activities you give them.`} onClose={onClose} />
      <form
        className="mt-4 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <label className="sr-only" htmlFor="path-invite-email">
          Their email
        </label>
        <input
          id="path-invite-email"
          type="email"
          inputMode="email"
          autoComplete="off"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Their email"
          className="motion-focus h-12 min-w-0 flex-1 rounded-full border border-stroke-control bg-bg-surface px-4 text-[15px] text-content-primary placeholder:text-content-tertiary focus:outline-none"
        />
        <Button type="submit" disabled={!email.trim() || busy !== null} className="h-12 rounded-full px-5 text-[15px] font-semibold">
          {busy === 'email' ? 'Sending...' : 'Send'}
        </Button>
      </form>
      <Button
        variant="outline"
        onClick={() => void copyLink()}
        disabled={busy !== null}
        className="mt-2 h-12 w-full rounded-full text-[15px] font-semibold"
      >
        {copied ? null : <Copy />}
        {copied ? 'Link copied' : busy === 'link' ? 'Making a link...' : 'Copy an invite link'}
      </Button>
      <SayIt words={sayItLine({ kind: 'invite', title })} onClose={onClose} />
      <ErrorLine text={error} />
      <Button
        variant="ghost"
        onClick={() => {
          onSnooze?.();
          onClose();
        }}
        className="mt-3 h-11 w-full rounded-full text-[15px] text-content-secondary"
      >
        {copied ? 'Done' : 'Not now'}
      </Button>
    </Sheet>
  );
}

async function saveNotes(taskId: string, description: string): Promise<string | null> {
  const token = await getAccessToken();
  if (!token) return 'Sign in again.';
  const response = await fetch(`/api/tasks/${encodeURIComponent(taskId)}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ description }),
  });
  const payload = (await response.json().catch(() => ({}))) as { task?: { description?: string | null }; error?: string };
  if (!response.ok) return payload.error || 'Could not save the amount.';
  useTaskStore.setState((state) => ({
    tasks: state.tasks.map((task) => (task.id === taskId ? { ...task, description } : task)),
  }));
  return null;
}

function ActivitySheet({ taskId, today, onClose }: { taskId: string; today: string; onClose: () => void }) {
  const task = useTaskStore((state) => state.tasks.find((entry) => entry.id === taskId) ?? null);
  const viewerId = useAuthStore((state) => state.user?.id ?? '');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!task) {
    return (
      <Sheet label="Activity" onClose={onClose}>
        <SheetHead title="This activity is gone" sub="It may have been deleted or moved." onClose={onClose} />
      </Sheet>
    );
  }

  const budget = isBudgetActivity(task);
  const due = task.dueDate ? pathDayLabel(task.dueDate.slice(0, 10)) : 'No due date';
  const late = Boolean(task.dueDate && task.dueDate.slice(0, 10) < today && !isTaskClosed(task.status));
  const who = !task.assignedToUserId || task.assignedToUserId === viewerId ? 'you' : task.assignedTo || 'a teammate';
  const done = task.status === 'done';

  const finish = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    markActed('tap');
    if (budget) {
      const value = parseNairaAmount(amount);
      if (value === null) {
        setBusy(false);
        setError('Type an amount, like 250k or 250,000.');
        return;
      }
      const failed = await saveNotes(task.id, withBudgetNote(task.description, value));
      if (failed) {
        setBusy(false);
        setError(failed);
        return;
      }
    }
    const result = await useTaskStore.getState().completeTask(task.id);
    setBusy(false);
    if (!result) {
      setError(useTaskStore.getState().error || 'Could not mark it done.');
      return;
    }
    window.dispatchEvent(new CustomEvent(TASKS_CHANGED_EVENT));
    onClose();
  };

  return (
    <Sheet label={task.title} onClose={onClose}>
      <div className="flex items-start gap-3">
        <span className="pt-1" onClickCapture={() => markActed('tap')}>
          <TaskCompletionCheckbox taskId={task.id} status={task.status} taskTitle={task.title} onBlocker={setError} />
        </span>
        <div className="min-w-0 flex-1">
          <SheetHead
            title={task.title}
            sub={`${late ? 'Late, was due' : 'Due'} ${due} · ${who}`}
            onClose={onClose}
          />
        </div>
      </div>
      {budget ? (
        <>
          <p className="mt-3 text-[15px] leading-[22px] text-content-secondary">
            How much you can spend on this rollout, in Naira. The plan uses it to pick what to pay for.
          </p>
          <label className="sr-only" htmlFor="path-budget">
            Amount
          </label>
          <input
            id="path-budget"
            inputMode="decimal"
            autoComplete="off"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="₦250,000"
            className="motion-focus mt-3 h-12 w-full rounded-full border border-stroke-control bg-bg-surface px-4 text-[15px] text-content-primary placeholder:text-content-tertiary focus:outline-none"
          />
        </>
      ) : task.description ? (
        <p className="mt-3 line-clamp-6 whitespace-pre-line text-[15px] leading-[22px] text-content-secondary">{task.description}</p>
      ) : null}
      <SayIt words={sayItLine(budget ? { kind: 'budget' } : { kind: 'activity', title: task.title })} onClose={onClose} />
      <ErrorLine text={error} />
      <div className="mt-4 flex flex-col gap-1">
        {done ? null : (
          <Button onClick={() => void finish()} disabled={busy} className="h-12 w-full rounded-full text-[15px] font-semibold">
            {busy ? 'Saving...' : budget ? 'Save and mark done' : 'Mark done'}
          </Button>
        )}
        <a href={activityPagePath(task.id)} className={buttonVariants({ variant: 'ghost', className: 'h-11 w-full rounded-full text-[15px]' })}>
          Open in the plan
        </a>
      </div>
    </Sheet>
  );
}
