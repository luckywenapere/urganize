/**
 * The rollout page's top line, one main button per state (Dec 2026, #1552,
 * founder approved mock docs/mocks/rollout-header).
 *
 * Pure rules, so a test can hold them: what the count says, when New activity
 * is the page's one filled button, and which phases open folded.
 */

/** Every activity on the rollout is done. 0 of 0 is an empty rollout, not a finished one. */
export function isRolloutDelivered(done: number, total: number): boolean {
  return total > 0 && done >= total;
}

/**
 * The count beside the title, in plain words (no DM Mono, no capitals).
 * `short` is the phone's: "12/40". Empty when there is nothing to count.
 */
export function rolloutProgressLabel(done: number, total: number, { short = false }: { short?: boolean } = {}): string {
  if (total <= 0) return '';
  if (isRolloutDelivered(done, total)) return 'All done';
  return short ? `${done}/${total}` : `${done} of ${total} done`;
}

/**
 * New activity is the filled button only while the rollout is being planned:
 * it has a plan and its release day has not come. Once the song is out the
 * smart link is the main thing, and New activity waits in the menu.
 */
export function showNewActivityButton({ hasPlan, released }: { hasPlan: boolean; released: boolean }): boolean {
  return hasPlan && !released;
}

/** A phase whose every activity is done opens folded, so a finished rollout reads as finished. */
export function phaseStartsFolded(summary: { done: number; total: number }): boolean {
  return isRolloutDelivered(summary.done, summary.total);
}

/**
 * Whether a phase's list shows. A search or filter opens every phase it
 * matched. Otherwise the person's own choice wins; with none, a finished phase
 * is folded and any other is open.
 */
export function isPhaseListOpen({
  summary,
  choice,
  filtering,
}: {
  summary: { done: number; total: number };
  /** True when the person folded it, false when they opened it, undefined when untouched. */
  choice: boolean | undefined;
  filtering: boolean;
}): boolean {
  if (filtering) return true;
  if (choice !== undefined) return !choice;
  return !phaseStartsFolded(summary);
}
