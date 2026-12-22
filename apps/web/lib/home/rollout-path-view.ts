/**
 * What the path card says (#1614, mock docs/mocks/home-with-path). Turns the
 * rules from ./rollout-path into the card's items, in road order: the first
 * item sits at the bottom of the card and release day at the top. Pure, so
 * every word is tested; components/home/RolloutPathCard.tsx only draws it.
 */

import { type PathStep, type RolloutPath, type SetupKey } from './rollout-path';

type Path = Extract<RolloutPath, { mode: 'path' }>;

export type PathNodeIcon = 'date' | 'plan' | 'invite' | 'first' | 'activity' | 'finish';

export type PathViewItem =
  | { type: 'divider'; key: string; label: string; right?: string }
  | { type: 'folded'; key: string; label: string; right: string }
  | {
      type: 'node';
      key: string;
      title: string;
      sub: string | null;
      state: 'done' | 'now' | 'later' | 'skipped' | 'finish';
      late: boolean;
      icon: PathNodeIcon;
      /** The step behind it, for Continue. Null on release day and the next-week step. */
      step: PathStep | null;
    };

export type RolloutPathView = {
  /** The line beside "Your path". */
  meta: string;
  items: PathViewItem[];
  continueLabel: string;
  /** "1 more drop", or null with only one drop. */
  switchLabel: string | null;
};

export const SETUP_TITLE: Record<SetupKey, string> = {
  date: 'Pick a release day',
  plan: 'Make the plan',
  invite: 'Invite one person',
  first: 'Do your first activity',
};

const DAY = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

/** "Tue 5 Jan" from YYYY-MM-DD. */
export function pathDayLabel(day: string): string {
  return DAY.format(new Date(`${day.slice(0, 10)}T00:00:00Z`)).replace(/,/g, '');
}

function weekRange(start: string, end: string): string {
  const [startDay, endDay] = [pathDayLabel(start), pathDayLabel(end)];
  // "Mon 4 to Sun 10 Jan": the month once when both ends share it.
  const startMonth = startDay.split(' ')[2];
  const endMonth = endDay.split(' ')[2];
  return startMonth === endMonth ? `${startDay.split(' ').slice(0, 2).join(' ')} to ${endDay}` : `${startDay} to ${endDay}`;
}

function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

function setupNode(step: Extract<PathStep, { kind: 'setup' }>, firstVisit: boolean): PathViewItem {
  const sub =
    step.state === 'skipped'
      ? 'Not now'
      : firstVisit && step.state === 'later'
        ? 'Later'
        : firstVisit && step.state === 'now' && step.key === 'date'
          ? 'About 1 min'
          : null;
  return { type: 'node', key: `setup-${step.key}`, title: SETUP_TITLE[step.key], sub, state: step.state, late: false, icon: step.key, step };
}

function finishNode(path: Path): PathViewItem {
  return {
    type: 'node',
    key: 'finish',
    title: 'Release day',
    sub: path.releaseDay ? pathDayLabel(path.releaseDay) : 'No date yet',
    state: 'finish',
    late: false,
    icon: 'finish',
    step: null,
  };
}

export function rolloutPathView(path: Path): RolloutPathView {
  const others = path.others.length;
  const switchLabel = others === 0 ? null : `${others} more ${others === 1 ? 'drop' : 'drops'}`;
  const items: PathViewItem[] = [];

  if (path.phase === 'first_visit') {
    const done = path.steps.filter((step) => step.state === 'done').length;
    const meta = `${done} of ${path.steps.length}`;
    items.push({ type: 'divider', key: 'first-visit', label: 'First visit', right: meta });
    for (const step of path.steps) if (step.kind === 'setup') items.push(setupNode(step, true));
    items.push({ type: 'divider', key: 'then', label: 'Then, week by week' });
    items.push(finishNode(path));
    return { meta, items, continueLabel: 'Continue', switchLabel };
  }

  const activities = path.steps.filter((step): step is Extract<PathStep, { kind: 'activity' }> => step.kind === 'activity');
  const inviteOpen = path.steps.some((step) => step.kind === 'setup' && step.key === 'invite');
  items.push({ type: 'folded', key: 'first-visit', label: 'First visit', right: `${inviteOpen ? 3 : 4} of 4` });
  items.push({ type: 'divider', key: 'this-week', label: 'This week', right: weekRange(path.week.start, path.week.end) });
  for (const step of path.steps) {
    if (step.kind === 'setup') {
      items.push(setupNode(step, false));
      continue;
    }
    items.push({
      type: 'node',
      key: `task-${step.taskId}`,
      title: step.title,
      sub: step.state === 'done' ? null : step.late ? `Late, was due ${pathDayLabel(step.dueDate)}` : pathDayLabel(step.dueDate),
      state: step.state,
      late: step.late,
      icon: 'activity',
      step,
    });
  }
  if (path.nextWeekOpen > 0) {
    const nextStart = addDays(path.week.end, 1);
    items.push({ type: 'divider', key: 'next-week', label: 'Next week' });
    items.push({
      type: 'node',
      key: 'next-week-count',
      title: `${path.nextWeekOpen} ${path.nextWeekOpen === 1 ? 'activity' : 'activities'}`,
      sub: `From ${pathDayLabel(nextStart)}`,
      state: 'later',
      late: false,
      icon: 'activity',
      step: null,
    });
  }
  items.push(finishNode(path));

  const doneCount = activities.filter((step) => step.state === 'done').length;
  const meta = activities.length === 0 ? 'Nothing due this week' : `${doneCount} of ${activities.length} this week`;
  return { meta, items, continueLabel: 'Continue', switchLabel };
}
