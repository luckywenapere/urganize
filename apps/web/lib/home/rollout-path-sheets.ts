/**
 * What Continue on the path opens (#1614 step 3, plan
 * docs/notes/2026-12-18-first-rollout-path-plan.md, mock docs/mocks/home-with-path
 * screens 2 and 5). Pure: no React, no storage, no clock.
 *
 *  - Pick a release day: three Fridays plus a month calendar.
 *  - Make the plan: the planner, as everywhere else.
 *  - Invite one person: email or a link.
 *  - An activity: its title, due date and notes, Mark done, Open in the plan.
 *    The budget activity takes an amount, saved in its notes (Oyin, 18 Dec).
 */

import { isMyTask } from '@/lib/home-desktop/tasks';
import { isTaskClosed } from '@/types/tasks';
import type { PathTask, RolloutPath } from './rollout-path';

type Path = Extract<RolloutPath, { mode: 'path' }>;

export type PathSheet =
  | { kind: 'date'; releaseId: string }
  | { kind: 'planner'; releaseId: string }
  | { kind: 'invite'; releaseId: string }
  | { kind: 'activity'; releaseId: string; taskId: string }
  | { kind: 'none' };

const isOpen = (task: PathTask) => !isTaskClosed(task.status);

/** The earliest open activity on the drop: yours first, then anyone's. */
function firstOpen(path: Path, tasks: readonly PathTask[], viewerId: string, owned: ReadonlySet<string>): string | null {
  const open = tasks
    .filter((task) => task.releaseId === path.releaseId && isOpen(task))
    .sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || a.title.localeCompare(b.title));
  const mine = open.find((task) => isMyTask(task, viewerId, owned));
  return (mine ?? open[0])?.id ?? null;
}

/** What Continue opens for the path's big step. */
export function continueTarget(
  path: Path,
  tasks: readonly PathTask[],
  viewerId: string,
  ownedReleaseIds: ReadonlySet<string>
): PathSheet {
  const step = path.steps[path.current];
  const releaseId = path.releaseId;
  if (!step) return { kind: 'none' };
  if (step.kind === 'activity') return { kind: 'activity', releaseId, taskId: step.taskId };
  switch (step.key) {
    case 'date':
      return { kind: 'date', releaseId };
    case 'plan':
      return { kind: 'planner', releaseId };
    case 'invite':
      return { kind: 'invite', releaseId };
    case 'first': {
      const taskId = firstOpen(path, tasks, viewerId, ownedReleaseIds);
      return taskId ? { kind: 'activity', releaseId, taskId } : { kind: 'none' };
    }
  }
}

// The budget step in the single, EP and album playbooks.
const BUDGET_TEMPLATE_IDS = new Set(['w8_set_rollout_budget', 'w13_set_budget', 'w17_set_budget']);
// A plan UrgAns wrote names it in words: "Set drop budget", "Set the budget".
const BUDGET_TITLE = /^set (the |your |a )?(drop |rollout |release )?budget\b/i;

export function isBudgetActivity(task: { templateTaskId?: string | null; title: string }): boolean {
  if (task.templateTaskId && BUDGET_TEMPLATE_IDS.has(task.templateTaskId)) return true;
  return BUDGET_TITLE.test(task.title.trim());
}

const MAX_NAIRA = 10_000_000_000;

/** "250k", "₦250,000", "1.5m" as whole Naira, or null when it is not an amount. */
export function parseNairaAmount(text: string): number | null {
  const cleaned = text.trim().toLowerCase().replace(/^(₦|ngn|n)\s*/, '').replace(/,/g, '').replace(/\s+/g, '');
  const match = /^(\d+(?:\.\d+)?)([km]?)$/.exec(cleaned);
  if (!match) return null;
  const scale = match[2] === 'k' ? 1_000 : match[2] === 'm' ? 1_000_000 : 1;
  const value = Math.round(Number(match[1]) * scale);
  if (!Number.isFinite(value) || value <= 0 || value > MAX_NAIRA) return null;
  return value;
}

export function nairaLabel(amount: number): string {
  return `₦${Math.round(amount).toLocaleString('en-NG')}`;
}

const BUDGET_LINE = /^Budget: ₦[\d,]+$/m;

/** The activity's notes with the budget line added, or the old one replaced. */
export function withBudgetNote(description: string | null | undefined, amount: number): string {
  const line = `Budget: ${nairaLabel(amount)}`;
  const notes = (description ?? '').trim();
  if (!notes) return line;
  if (BUDGET_LINE.test(notes)) return notes.replace(BUDGET_LINE, line);
  return `${notes}\n\n${line}`;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** One month as calendar cells, Monday first: null pads the first week and the last. */
export function monthGrid(year: number, month: number): (string | null)[] {
  const first = new Date(Date.UTC(year, month, 1));
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7;
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= days; day += 1) {
    cells.push(`${first.getUTCFullYear()}-${pad(first.getUTCMonth() + 1)}-${pad(day)}`);
  }
  while (cells.length % 7) cells.push(null);
  return cells;
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "Friday 19 March". */
export function spokenDay(day: string): string {
  const date = new Date(`${day}T12:00:00Z`);
  return `${WEEKDAYS[date.getUTCDay()]} ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
}

/** The words under "Or tell your assistant:" on each sheet. */
export function sayItLine(
  sheet: { kind: 'date'; day: string } | { kind: 'invite'; title: string } | { kind: 'activity'; title: string } | { kind: 'budget' }
): string {
  switch (sheet.kind) {
    case 'date':
      return `Put it out on ${spokenDay(sheet.day)}`;
    case 'invite':
      return `Invite someone to ${sheet.title}`;
    case 'activity':
      return `Mark ${sheet.title} done`;
    case 'budget':
      return 'Our budget is 250k';
  }
}
