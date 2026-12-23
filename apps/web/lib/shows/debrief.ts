// The show debrief (#1678, mock screen 8). The morning after a show the
// artist is asked three things: how the crowd took it, what worked, and what
// to change. What to change comes back on their next show, so the lesson is
// in front of them while they prep. Pure, so the rules are tested.

import { showDayLabel } from './questions';

export const DEBRIEF_MOODS = ['great', 'okay', 'flat'] as const;
export type DebriefMood = (typeof DEBRIEF_MOODS)[number];

export const DEBRIEF_MOOD_LABELS: Record<DebriefMood, string> = {
  great: 'Great',
  okay: 'Okay',
  flat: 'Flat',
};

/** The longest answer the two text questions take. */
export const DEBRIEF_TEXT_MAX = 280;

type Details = Record<string, unknown>;

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

export function isDebriefMood(value: unknown): value is DebriefMood {
  return typeof value === 'string' && (DEBRIEF_MOODS as readonly string[]).includes(value);
}

/** The show has happened (its day is before today, Lagos). */
export function showHasPassed(details: Details, today: string): boolean {
  const day = text(details.show_date);
  return Boolean(day && day < today);
}

/** The debrief is due: the show has passed and the first answer is not in. */
export function needsDebrief(details: Details, today: string): boolean {
  return showHasPassed(details, today) && !isDebriefMood(details.debrief_mood);
}

/** The one line a finished debrief shrinks to: "Great · The call-and-response". */
export function debriefSummary(details: Details): string | null {
  if (!isDebriefMood(details.debrief_mood)) return null;
  const worked = text(details.debrief_worked);
  return [DEBRIEF_MOOD_LABELS[details.debrief_mood], worked].filter(Boolean).join(' · ');
}

export type PastShow = { id: string; details: Details };
export type ShowLesson = { showId: string; venue: string | null; showDate: string; change: string };

/**
 * What the artist said to change at their most recent earlier show, for the
 * show at `showDate`. Only shows before this one count, and only one that has
 * an answer to "what would you change".
 */
export function lessonForShow(showId: string, showDate: string | null, others: readonly PastShow[]): ShowLesson | null {
  let best: ShowLesson | null = null;
  for (const other of others) {
    if (other.id === showId) continue;
    const day = text(other.details.show_date);
    const change = text(other.details.debrief_change);
    if (!day || !change) continue;
    if (showDate && day >= showDate) continue;
    if (best && best.showDate >= day) continue;
    best = { showId: other.id, venue: text(other.details.venue), showDate: day, change };
  }
  return best;
}

/** "Last time at Hard Rock (Sun 20 Dec) you said:" */
export function lessonLead(lesson: ShowLesson): string {
  const where = lesson.venue ? ` at ${lesson.venue}` : '';
  return `Last time${where} (${showDayLabel(lesson.showDate)}) you said you would change:`;
}

/** The morning-after push. */
export function debriefPush(venue: string | null): { title: string; body: string } {
  return {
    title: venue ? `How did ${venue} go?` : 'How did the show go?',
    body: 'Three quick questions while it is fresh. What you would change comes back before your next show.',
  };
}

/** One push per show: a second run the same day replaces it on the phone. */
export function debriefTag(showId: string): string {
  return `show-debrief-${showId}`;
}

/** `today` minus `days`, YYYY-MM-DD. */
export function daysBefore(today: string, days: number): string {
  const [y, m, d] = today.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d - days)).toISOString().slice(0, 10);
}

/** How long Home keeps asking about a show nobody has answered for. After a
 *  week the memory is gone; the show's own page still takes the answer. */
export const DEBRIEF_ASK_DAYS = 7;
