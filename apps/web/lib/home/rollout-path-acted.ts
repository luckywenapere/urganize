/**
 * When this page last did something a path step could follow from (#1614
 * step 5): a tap on the path or its sheets, or the assistant acting after a
 * typed message or in a voice call. In memory only, for this tab: the path's
 * "step done" event reads it to say how the step got done (whoActed).
 */

import type { ActedMarks } from './rollout-path-events';

const marks: ActedMarks = { tap: null, typed: null, voice: null };

export function markActed(how: keyof ActedMarks): void {
  marks[how] = Date.now();
}

export function readActed(): ActedMarks {
  return { ...marks };
}

/** Drops whose planner was opened from the path, and when. Cleared once counted. */
const plansStarted = new Map<string, number>();

export function markPlanStarted(releaseId: string): void {
  plansStarted.set(releaseId, Date.now());
}

export function readPlansStarted(): ReadonlyMap<string, number> {
  return plansStarted;
}

export function clearPlanStarted(releaseId: string): void {
  plansStarted.delete(releaseId);
}
