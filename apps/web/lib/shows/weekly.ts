// The weekly show reminder (#1661). One push a week per show for each person
// with prep steps that week, on Monday morning in Lagos, instead of a push 7
// and 3 days before every step (a 3-week show has about 11 steps, so that was
// over 30 pushes). The day-before and late nudges stay, and name the show.
// Pure, so the week, the words and who gets it are tested.

import { showDayLabel } from './questions';

/** Lagos is UTC+1 all year, so a fixed offset is exact. */
const LAGOS_OFFSET_MS = 3_600_000;
const DAY_MS = 86_400_000;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function dayToUtc(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function utcToDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Today in Lagos, YYYY-MM-DD. */
export function lagosDay(now: Date): string {
  return utcToDay(now.getTime() + LAGOS_OFFSET_MS);
}

/** The weekly push goes out on Monday, Lagos time. */
export function isWeeklyReminderDay(now: Date): boolean {
  return new Date(dayToUtc(lagosDay(now))).getUTCDay() === 1;
}

/** Monday to Sunday (Lagos) of the week holding `today`. */
export function weekOf(today: string): { start: string; end: string } {
  const ms = dayToUtc(today);
  const fromMonday = (new Date(ms).getUTCDay() + 6) % 7;
  const start = ms - fromMonday * DAY_MS;
  return { start: utcToDay(start), end: utcToDay(start + 6 * DAY_MS) };
}

export type WeeklyStep = { title: string; dueDay: string; assigneeId: string | null };
export type WeeklyShow = { id: string; artistId: string; venue: string; showDate: string };

/**
 * The steps due this week, per person, soonest first. A step with no owner is
 * left out (there is nobody to tell), and so is a show that has passed.
 */
export function stepsThisWeek(show: WeeklyShow, steps: readonly WeeklyStep[], today: string): Map<string, WeeklyStep[]> {
  const out = new Map<string, WeeklyStep[]>();
  if (show.showDate < today) return out;
  const { start, end } = weekOf(today);
  for (const step of [...steps].sort((a, b) => a.dueDay.localeCompare(b.dueDay))) {
    if (!step.assigneeId || step.dueDay < start || step.dueDay > end) continue;
    out.set(step.assigneeId, [...(out.get(step.assigneeId) ?? []), step]);
  }
  return out;
}

/** "This week for Hard Rock" / "Sun 10 Jan · Pick your set (Tue), Full run (Sat)". */
export function weeklyMessage(show: WeeklyShow, steps: readonly WeeklyStep[], today: string): { title: string; body: string } {
  const listed = steps.slice(0, 3).map((s) => `${s.title} (${DAYS[new Date(dayToUtc(s.dueDay)).getUTCDay()]})`);
  const more = steps.length > 3 ? `, and ${steps.length - 3} more` : '';
  const { end } = weekOf(today);
  const when = show.showDate <= end ? `Show day is ${showDayLabel(show.showDate)}` : showDayLabel(show.showDate);
  return {
    title: `This week for ${show.venue}`,
    body: `${when} · ${listed.join(', ')}${more}`,
  };
}

/** The push tag: one per show per week, so a second run the same day replaces
 *  the first on the phone instead of adding another. */
export function weeklyTag(showId: string, today: string): string {
  return `show-week-${showId}-${weekOf(today).start}`;
}

/** Show prep steps get their own weekly push; the 7 and 3 day ones are left out. */
export function isShowPlanTask(metadata: unknown): boolean {
  if (!metadata || typeof metadata !== 'object') return false;
  const plan = (metadata as Record<string, unknown>).show_plan;
  return Boolean(plan && typeof plan === 'object');
}
