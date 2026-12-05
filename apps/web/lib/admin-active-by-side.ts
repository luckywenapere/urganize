// "Who is active, by side" on the admin Overview (#1545, founder approved the
// mock 2026-12-05). Weekly active people split into two sides, so the founder
// can see whether the paying side falls while curators come back.
//
// PURE: rows in, numbers out. The route (app/api/admin/overview) does the reads.
//
// The rules, each a founder decision:
//  - "Active" is exactly the Metrics weekly chart's: collectActivity in
//    lib/usage-metrics.ts (did something, opened the app, signed in, or had
//    it on screen), Monday to Sunday Lagos weeks, our own accounts left out.
//  - Curators are curator-only accounts (profiles.role = 'curator'). Everyone
//    else is "Artists, managers, labels": invited teammates, producers and
//    people who never answered Who are you? included.
//  - A curator who also runs releases (a curator profile on an account whose
//    role is not 'curator') counts on the artist side. `dualActive` says how
//    many of them were active in the 12 weeks.
//  - "Came back": active 3 or more weeks in a row, on a run that is still
//    going (it ends this week or last week).
//  - The curator list: curators active in the last 14 Lagos days.

import { composeDraftHref } from './email/compose-prefill';
import { presenceDay } from './presence';
import {
  WEEKLY_POINTS,
  collectActivity,
  trailingDays,
  trailingWeeks,
  weekStartDay,
  type UsageMetricsInput,
} from './usage-metrics';

export type ActivitySide = 'team' | 'curators';

export const SIDE_LABEL: Record<ActivitySide, string> = {
  team: 'Artists, managers, labels',
  curators: 'Curators',
};

/** Weeks in a row that make someone "came back". */
export const CAME_BACK_WEEKS = 3;
/** The curator list covers people active in this many days, today included. */
export const CURATOR_LIST_DAYS = 14;

export type SideCounts = { team: number; curators: number; total: number };

export type SideWeek = SideCounts & {
  /** The Monday that starts the Lagos week, "YYYY-MM-DD". */
  weekStart: string;
  /** "14 Sep". */
  label: string;
};

export type ActiveCurator = {
  userId: string;
  name: string;
  email: string | null;
  /** Of the 12 weeks on the chart, how many they were active in. */
  weeksActive: number;
  /** Oldest first, one per chart week: whether they were active. */
  weekPattern: boolean[];
  lastActiveAt: string;
  /** The admin email page with a short note filled in; null without a usable email. */
  draftHref: string | null;
};

export type ActiveBySide = {
  /** Oldest first; the last is this week, still going. */
  weeks: SideWeek[];
  thisWeek: SideCounts;
  lastWeek: SideCounts;
  /** Full weeks in a row, ending last week, that each side fell or rose. */
  trend: { teamFalling: number; teamRising: number; curatorsFalling: number; curatorsRising: number };
  cameBack: { team: number; curators: number };
  curators: ActiveCurator[];
  /** Curators who also run releases, active in the 12 weeks and counted on
   *  the artist side; null when curator profiles could not be read. */
  dualActive: number | null;
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-09-14" -> "14 Sep". */
export function weekLabel(day: string): string {
  return `${Number(day.slice(8, 10))} ${MONTHS[Number(day.slice(5, 7)) - 1] ?? ''}`;
}

export function sideOf(role: string | null | undefined): ActivitySide {
  return String(role || '').trim() === 'curator' ? 'curators' : 'team';
}

/** How many weeks in a row, ending at the last value, each value moved the given way. */
export function runLength(values: number[], way: 'up' | 'down'): number {
  let run = 0;
  for (let index = values.length - 1; index > 0; index -= 1) {
    const moved = way === 'up' ? values[index] > values[index - 1] : values[index] < values[index - 1];
    if (!moved) break;
    run += 1;
  }
  return run;
}

/** A run of at least CAME_BACK_WEEKS active weeks that ends this week or last week. */
export function cameBack(activeWeeks: boolean[]): boolean {
  const last = activeWeeks.length - 1;
  const end = activeWeeks[last] ? last : activeWeeks[last - 1] ? last - 1 : -1;
  if (end < 0) return false;
  let run = 0;
  for (let index = end; index >= 0 && activeWeeks[index]; index -= 1) run += 1;
  return run >= CAME_BACK_WEEKS;
}

/** The one-line trend note over the chart; null when nothing has a run of 2 or more weeks. */
export function trendLine(trend: ActiveBySide['trend']): { text: string; warn: boolean } | null {
  const parts: string[] = [];
  if (trend.teamFalling >= 2) parts.push(`${SIDE_LABEL.team} fell ${trend.teamFalling} weeks running.`);
  else if (trend.teamRising >= 2) parts.push(`${SIDE_LABEL.team} rose ${trend.teamRising} weeks running.`);
  if (trend.curatorsRising >= 2) parts.push(`Curators rose ${trend.curatorsRising} weeks running.`);
  else if (trend.curatorsFalling >= 2) parts.push(`Curators fell ${trend.curatorsFalling} weeks running.`);
  if (parts.length === 0) return null;
  return { text: parts.join(' '), warn: trend.teamFalling >= 2 };
}

function curatorDraft(name: string, email: string | null): string | null {
  const first = name.trim().split(/\s+/)[0] || 'there';
  return composeDraftHref({
    to: email,
    subject: 'Checking in from Urganize',
    body: `Hi ${first},\n\nThanks for using Urganize lately. How is it going on your side? Is there anything we can make easier for you?\n\n`,
  });
}

export function buildActiveBySide(input: UsageMetricsInput, curatorProfileIds: Set<string> | null): ActiveBySide {
  const { activeDays, lastSeen } = collectActivity(input);
  const peopleById = new Map(input.people.map((person) => [person.userId, person]));
  const weekStarts = trailingWeeks(input.now, WEEKLY_POINTS);
  const weekIndex = new Map(weekStarts.map((week, index) => [week, index]));
  const listDays = new Set(trailingDays(input.now, CURATOR_LIST_DAYS));

  const weeks: SideWeek[] = weekStarts.map((weekStart) => ({
    weekStart,
    label: weekLabel(weekStart),
    team: 0,
    curators: 0,
    total: 0,
  }));
  const came = { team: 0, curators: 0 };
  const curators: ActiveCurator[] = [];
  let dual = 0;

  for (const [userId, days] of activeDays) {
    const person = peopleById.get(userId);
    const side = sideOf(person?.role);
    const pattern = weekStarts.map(() => false);
    let recent = false;
    for (const day of days) {
      const index = weekIndex.get(weekStartDay(day));
      if (index !== undefined) pattern[index] = true;
      if (listDays.has(day)) recent = true;
    }
    const weeksActive = pattern.filter(Boolean).length;
    if (weeksActive === 0) continue;
    pattern.forEach((on, index) => {
      if (!on) return;
      weeks[index][side] += 1;
      weeks[index].total += 1;
    });
    if (cameBack(pattern)) came[side] += 1;
    if (side === 'team' && curatorProfileIds?.has(userId)) dual += 1;
    if (side === 'curators' && recent) {
      const name = person?.name?.trim() || person?.email?.split('@')[0] || `Account ${userId.slice(0, 8)}`;
      const seen = lastSeen.get(userId);
      const lastDay = [...days].sort().pop() ?? presenceDay(input.now);
      curators.push({
        userId,
        name,
        email: person?.email ?? null,
        weeksActive,
        weekPattern: pattern,
        lastActiveAt: new Date(seen ? seen.at : Date.parse(`${lastDay}T11:00:00.000Z`)).toISOString(),
        draftHref: curatorDraft(name, person?.email ?? null),
      });
    }
  }

  curators.sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt) || a.name.localeCompare(b.name));

  // Trends use full weeks only (they end last week): this week is still going.
  const full = weeks.slice(0, -1);
  const team = full.map((week) => week.team);
  const cur = full.map((week) => week.curators);
  const pick = (week: SideWeek | undefined): SideCounts => ({
    team: week?.team ?? 0,
    curators: week?.curators ?? 0,
    total: week?.total ?? 0,
  });

  return {
    weeks,
    thisWeek: pick(weeks[weeks.length - 1]),
    lastWeek: pick(weeks[weeks.length - 2]),
    trend: {
      teamFalling: runLength(team, 'down'),
      teamRising: runLength(team, 'up'),
      curatorsFalling: runLength(cur, 'down'),
      curatorsRising: runLength(cur, 'up'),
    },
    cameBack: came,
    curators,
    dualActive: curatorProfileIds ? dual : null,
  };
}

/** "Today", "Yesterday", "3 days ago", Lagos days. */
export function lastActiveLabel(iso: string, now: Date): string {
  const day = presenceDay(new Date(iso));
  const today = presenceDay(now);
  const diff = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${day}T00:00:00Z`)) / 86_400_000);
  if (diff <= 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return `${diff} days ago`;
}
