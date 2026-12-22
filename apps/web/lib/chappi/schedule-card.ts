// The card the assistant shows before it sets or moves a release day
// (Oyin, 18 Dec 2026, #1614: ask "Yes, do it?" first, by tap, typing or
// voice). Pure, so the words are tested; schedule_release's confirm builder
// in tool-families/releases.ts looks the drop up and calls this.

import type { ChappiConfirmOutcome } from './tool-families/shared';

const DAY = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** "Fri 19 Mar 2027" from YYYY-MM-DD (or a timestamp starting with one). */
export function releaseDayLabel(value: string): string {
  return DAY.format(new Date(`${value.slice(0, 10)}T00:00:00Z`)).replace(/,/g, '');
}

export function describeScheduleCard(
  release: { title: string; releaseDate: string | null },
  newDate: string,
  activityCount: number
): ChappiConfirmOutcome {
  const next = releaseDayLabel(newDate);
  const current = release.releaseDate ? release.releaseDate.slice(0, 10) : null;
  if (current === newDate) {
    return { ok: false, summary: `The release day is already ${next}. Nothing to change.` };
  }
  if (!current) {
    return {
      ok: true,
      title: `Set the release day for "${release.title}" to ${next}?`,
      detail: 'Your plan is built from this day.',
      confirmLabel: 'Yes, do it',
    };
  }
  return {
    ok: true,
    title: `Move "${release.title}" from ${releaseDayLabel(current)} to ${next}?`,
    detail:
      activityCount === 1
        ? 'Its 1 activity moves with it.'
        : activityCount > 0
          ? `Its ${activityCount} activities move with it.`
          : 'Your plan is built from this day.',
    confirmLabel: 'Yes, do it',
  };
}
