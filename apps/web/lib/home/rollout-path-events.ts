/**
 * Counting the path (#1614 step 5): which steps just turned done, and who did
 * it (a tap on the path, the assistant by chat, the assistant by voice, or
 * somewhere else, such as a teammate or another device). Pure; the marks are
 * kept in lib/home/rollout-path-acted.ts.
 */

import type { PathStep, RolloutPath } from './rollout-path';

type Path = Extract<RolloutPath, { mode: 'path' }>;
type Seen = Pick<Path, 'releaseId' | 'steps'>;

export type PathHow = 'tap' | 'typed' | 'voice' | 'elsewhere';
export type ActedMarks = { tap: number | null; typed: number | null; voice: number | null };

/** A tap on the path counts for this long; the assistant's turn for a little longer. */
const TAP_MS = 15_000;
const ASSISTANT_MS = 45_000;

export function pathStepKey(step: PathStep): string {
  return step.kind === 'setup' ? `setup:${step.key}` : `task:${step.taskId}`;
}

/** The step name the events carry. */
export function pathStepName(step: PathStep): 'date' | 'plan' | 'invite' | 'first' | 'activity' {
  return step.kind === 'setup' ? step.key : 'activity';
}

/**
 * Steps open in `before` and done in `after`, on the same drop. When the first
 * visit ends (its last step, "do your first activity", is done) the path turns
 * into the week, so that step is counted from the change of phase. In the week
 * a sent invite leaves the path, so it counts unless "Not now" hid it.
 */
export function newlyDoneSteps(before: Seen | null, after: Seen, inviteSnoozed = false): PathStep[] {
  if (!before || before.releaseId !== after.releaseId) return [];
  const doneAfter = new Map(after.steps.map((step) => [pathStepKey(step), step.state === 'done']));
  const done: PathStep[] = [];
  for (const step of before.steps) {
    if (step.state === 'done') continue;
    const key = pathStepKey(step);
    const gone = !doneAfter.has(key);
    const firstEnded = key === 'setup:first' && gone && after.steps.every((entry) => entry.kind === 'activity' || entry.key === 'invite');
    // In the week the invite step leaves the path once it is done; "Not now" also hides it.
    const inviteSent = key === 'setup:invite' && gone && !inviteSnoozed && !firstEnded && before.steps.every((entry) => entry.kind === 'activity' || entry.key === 'invite');
    if (doneAfter.get(key) === true || firstEnded || inviteSent) done.push({ ...step, state: 'done' } as PathStep);
  }
  return done;
}

export function whoActed(marks: ActedMarks, now: number): PathHow {
  if (marks.tap !== null && now - marks.tap <= TAP_MS) return 'tap';
  const typed = marks.typed !== null && now - marks.typed <= ASSISTANT_MS ? marks.typed : null;
  const voice = marks.voice !== null && now - marks.voice <= ASSISTANT_MS ? marks.voice : null;
  if (typed === null && voice === null) return 'elsewhere';
  if (voice === null) return 'typed';
  if (typed === null) return 'voice';
  return voice >= typed ? 'voice' : 'typed';
}
