/**
 * Choosing which drop Your path follows (#1723, mock docs/mocks/path-drop-picker,
 * Oyin approved 24 Dec 2026). The list behind the picker, its words, and the
 * drop a person picked, remembered in this browser.
 *
 * Counts come from buildRolloutPath itself, one drop at a time, so a row never
 * disagrees with the path it opens. The picked drop needs no clearing: once it
 * is out (or gone) buildRolloutPath falls back to the nearest release day.
 */

import { readPersistedState, writePersistedState } from '@/lib/persisted-state';
import { buildRolloutPath, pathRollouts, type RolloutPathInput } from './rollout-path';
import { pathDayLabel, SETUP_TITLE } from './rollout-path-view';

export type DropChoice = {
  id: string;
  title: string;
  /** YYYY-MM-DD, or null when no release day is picked yet. */
  releaseDay: string | null;
  /** Your open activities on its path that are late, and that are still to come this week. */
  late: number;
  due: number;
  /** The next first-visit step, or null once the first visit is over. */
  nextStep: string | null;
};

export function dropChoices(input: Omit<RolloutPathInput, 'chosenReleaseId'>): DropChoice[] {
  return pathRollouts(input.releases, input.today).flatMap((entry) => {
    const path = buildRolloutPath({ ...input, chosenReleaseId: entry.id });
    if (path.mode !== 'path') return [];
    const step = path.phase === 'first_visit' ? path.steps[path.current] : undefined;
    const open = path.steps.flatMap((item) => (item.kind === 'activity' && item.state !== 'done' ? [item] : []));
    return [
      {
        id: path.releaseId,
        title: path.title,
        releaseDay: path.releaseDay,
        late: open.filter((item) => item.late).length,
        due: open.filter((item) => !item.late).length,
        nextStep: step?.kind === 'setup' ? SETUP_TITLE[step.key] : null,
      },
    ];
  });
}

/** The small line under a drop in the list. `late` is drawn in the late colour. */
export function dropLine(choice: DropChoice): { day: string | null; late: string | null; rest: string | null } {
  const late = choice.late > 0 ? `${choice.late} late` : null;
  const due = choice.due > 0 ? `${choice.due} due this week` : late ? null : 'Nothing due this week';
  return { day: choice.releaseDay ? pathDayLabel(choice.releaseDay) : null, late, rest: choice.nextStep ?? due };
}

const VERSION = 1;
const isId = (value: unknown): value is string => typeof value === 'string' && value !== '';

export function chosenDropKey(userId: string): string {
  return userId ? `urganize.home.path-drop.${userId}` : '';
}

export function readChosenDrop(userId: string): string | null {
  return readPersistedState(chosenDropKey(userId), VERSION, isId);
}

export function writeChosenDrop(userId: string, releaseId: string): void {
  try {
    writePersistedState(chosenDropKey(userId), VERSION, releaseId);
  } catch {
    // Storage is full or blocked: the pick still holds until the page reloads.
  }
}
