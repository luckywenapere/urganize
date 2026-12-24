/**
 * Your path on Home (#1614, plan docs/notes/2026-12-18-first-rollout-path-plan.md,
 * mock docs/mocks/home-with-path, Oyin approved 18 Dec 2026).
 *
 * While you have a drop before its release day, Home's "Your activities" card
 * becomes a path: your activities up the screen toward release day, one big
 * step at a time. This file decides what the path holds. Pure: no React, no
 * storage, no clock (today is passed in), and nothing new is saved. Every tick
 * comes from what the app already stores.
 *
 *  - Which drop: the nearest release day today or later, then drops with no
 *    date yet. The picker on the card (#1723) chooses another (`chosenReleaseId`).
 *  - The first visit: pick a release day, make the plan, invite one person, do
 *    your first activity. A step is done when the thing it asks for exists.
 *    "Not now" on the invite puts it off for the rest of that week. The first
 *    visit ends for good once any activity on the drop is done, so a teammate
 *    leaving, or a team that never invites, never brings it back.
 *  - After that, the week (Monday to Sunday): the activities that are yours
 *    (isMyTask: given to you, or to nobody on a drop you own) due that week,
 *    all of them (Oyin, 24 Dec 2026, #1723), with last week's late ones kept
 *    when they are on the drop's short main list (selectKeyTaskIds, the same
 *    pick as Home's list). The big step is the oldest late one,
 *    otherwise the earliest due. An invite not yet sent and not put off this
 *    week is one more step at the end.
 *  - After release day, or with no drop coming, Home shows the plain list.
 */

import { isMyTask, type HomeFocusTask } from '@/lib/home-desktop/tasks';
import { selectKeyTaskIds } from '@/lib/plan-focus';
import { isTaskClosed } from '@/types/tasks';

export type PathRelease = {
  id: string;
  title: string;
  /** YYYY-MM-DD, or null when no release day is picked yet. */
  releaseDate: string | null;
  ownedByViewer: boolean;
  /** People on the drop's team, the viewer included. */
  teamSize: number;
  /** An invite to this team is waiting to be accepted. */
  inviteSent: boolean;
};

/** A task as Home reads it, with what the short main list needs. */
export type PathTask = HomeFocusTask;

export type SetupKey = 'date' | 'plan' | 'invite' | 'first';
export const SETUP_ORDER: readonly SetupKey[] = ['date', 'plan', 'invite', 'first'];

export type PathStep =
  | { kind: 'setup'; key: SetupKey; state: 'done' | 'now' | 'later' | 'skipped' }
  | { kind: 'activity'; taskId: string; title: string; dueDate: string; state: 'done' | 'now' | 'later'; late: boolean };

export type RolloutPath =
  | { mode: 'list' }
  | {
      mode: 'path';
      releaseId: string;
      title: string;
      releaseDay: string | null;
      phase: 'first_visit' | 'week';
      /** In road order, first to last: the card draws it bottom to top. */
      steps: PathStep[];
      /** Index of the big step in `steps`, or -1 when nothing is open. */
      current: number;
      week: { start: string; end: string };
      /** Your open activities due next week, for the "Next week" step. */
      nextWeekOpen: number;
      /** The other drops before release day, for the drop picker. */
      others: string[];
    };

export type RolloutPathInput = {
  releases: readonly PathRelease[];
  tasks: readonly PathTask[];
  viewerId: string;
  /** YYYY-MM-DD in Lagos (lagosToday). */
  today: string;
  chosenReleaseId?: string | null;
  /** The Monday of the week "Not now" was pressed on the invite step. */
  inviteSnoozedWeek?: string | null;
};

const DAY_MS = 86_400_000;

function dayOf(value: string | null): string | null {
  if (!value) return null;
  const day = value.slice(0, 10);
  return Number.isFinite(Date.parse(`${day}T00:00:00Z`)) ? day : null;
}

function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** The Monday to Sunday week a day sits in. */
export function weekOf(day: string): { start: string; end: string } {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 is Sunday
  const start = addDays(day, -((weekday + 6) % 7));
  return { start, end: addDays(start, 6) };
}

/** Drops the path can follow, in the order it picks them. */
export function pathRollouts<R extends PathRelease>(releases: readonly R[], today: string): R[] {
  const dated = releases
    .filter((entry) => {
      const day = dayOf(entry.releaseDate);
      return day !== null && day >= today;
    })
    .sort((a, b) => (a.releaseDate ?? '').localeCompare(b.releaseDate ?? '') || a.title.localeCompare(b.title));
  const undated = releases.filter((entry) => dayOf(entry.releaseDate) === null);
  return [...dated, ...undated];
}

const isDone = (task: PathTask) => task.status === 'done';
const isOpen = (task: PathTask) => !isDone(task) && !isTaskClosed(task.status);

export function buildRolloutPath(input: RolloutPathInput): RolloutPath {
  const { releases, tasks, viewerId, today } = input;
  const candidates = pathRollouts(releases, today);
  if (!viewerId || candidates.length === 0) return { mode: 'list' };

  const picked = candidates.find((entry) => entry.id === input.chosenReleaseId) ?? candidates[0];
  const others = candidates.filter((entry) => entry.id !== picked.id).map((entry) => entry.id);
  const week = weekOf(today);
  const base = {
    mode: 'path' as const,
    releaseId: picked.id,
    title: picked.title,
    releaseDay: dayOf(picked.releaseDate),
    week,
    others,
  };

  const onDrop = tasks.filter((task) => task.releaseId === picked.id);
  const done: Record<SetupKey, boolean> = {
    date: base.releaseDay !== null,
    plan: onDrop.length > 0,
    invite: picked.teamSize > 1 || picked.inviteSent,
    first: onDrop.some(isDone),
  };
  const inviteSkipped = !done.invite && input.inviteSnoozedWeek === week.start;

  if (!done.first) {
    let current = -1;
    const steps: PathStep[] = SETUP_ORDER.map((key, index) => {
      if (done[key]) return { kind: 'setup', key, state: 'done' };
      if (key === 'invite' && inviteSkipped) return { kind: 'setup', key, state: 'skipped' };
      if (current === -1) {
        current = index;
        return { kind: 'setup', key, state: 'now' };
      }
      return { kind: 'setup', key, state: 'later' };
    });
    return { ...base, phase: 'first_visit', steps, current, nextWeekOpen: 0 };
  }

  const owned = new Set(releases.filter((entry) => entry.ownedByViewer).map((entry) => entry.id));
  const key = selectKeyTaskIds([...onDrop]);
  const mine = onDrop.filter(
    (task) => isMyTask(task, viewerId, owned) && !(isTaskClosed(task.status) && !isDone(task))
  );
  const dated = mine.flatMap((task) => {
    const due = dayOf(task.dueDate);
    return due ? [{ task, due }] : [];
  });
  // Late work from last week stays while it is on the short main list; the rest lives in the plan.
  const lateFrom = addDays(week.start, -7);
  const late = dated.filter(({ task, due }) => key.has(task.id) && isOpen(task) && due >= lateFrom && due < week.start);
  const thisWeek = dated.filter(({ due }) => due >= week.start && due <= week.end);
  const byDue = (a: { task: PathTask; due: string }, b: { task: PathTask; due: string }) =>
    a.due.localeCompare(b.due) || a.task.title.localeCompare(b.task.title);
  const road = [...late.sort(byDue), ...thisWeek.sort(byDue)];
  const current = road.findIndex(({ task }) => isOpen(task));

  const steps: PathStep[] = road.map(({ task, due }, index) => ({
    kind: 'activity',
    taskId: task.id,
    title: task.title,
    dueDate: due,
    state: isDone(task) ? 'done' : index === current ? 'now' : 'later',
    late: isOpen(task) && due < today,
  }));
  let big = current;
  if (!done.invite && !inviteSkipped) {
    if (big === -1) big = steps.length;
    steps.push({ kind: 'setup', key: 'invite', state: big === steps.length ? 'now' : 'later' });
  }
  const next = weekOf(addDays(week.end, 1));
  const nextWeekOpen = dated.filter(({ task, due }) => isOpen(task) && due >= next.start && due <= next.end).length;
  return { ...base, phase: 'week', steps, current: big, nextWeekOpen };
}
