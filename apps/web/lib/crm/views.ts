// What the CRM pages show, worked out from rows (#1485). Pure, no IO.

import type { TeamAccessState } from '@/lib/team-billing';
import { isOpenStage, stageRank, STAGES_BY_KIND, type CrmKind, type CrmStage } from './stages';

const DAY_MS = 24 * 60 * 60 * 1000;
const LAGOS_OFFSET_MS = 60 * 60 * 1000;

/** Today's date in Lagos (UTC+1, no daylight saving), YYYY-MM-DD. */
export function lagosToday(now: Date = new Date()): string {
  return new Date(now.getTime() + LAGOS_OFFSET_MS).toISOString().slice(0, 10);
}

export function lagosWeekday(now: Date = new Date()): string {
  return new Date(now.getTime() + LAGOS_OFFSET_MS).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });
}

export function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Whole days from one YYYY-MM-DD to another (positive when `to` is later). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

// ── Today ────────────────────────────────────────────────────────────────────

export type FollowupRow = {
  id: string;
  personId: string;
  title: string;
  dueOn: string;
  dueTime: string | null;
  assigneeUserId: string;
  doneAt: string | null;
};

export type TodayEntry = FollowupRow & { lateDays: number };

/** Open follow-ups due today or earlier, split into yours and the team's, latest due first within each. */
export function buildToday(followups: FollowupRow[], me: string, today: string): { mine: TodayEntry[]; team: TodayEntry[] } {
  const due = followups
    .filter((row) => !row.doneAt && row.dueOn <= today)
    .map((row) => ({ ...row, lateDays: Math.max(0, daysBetween(row.dueOn, today)) }))
    .sort((a, b) => b.lateDays - a.lateDays || (a.dueTime || '99:99').localeCompare(b.dueTime || '99:99'));
  return { mine: due.filter((row) => row.assigneeUserId === me), team: due.filter((row) => row.assigneeUserId !== me) };
}

/** "11:00", "Today", "5 days late". */
export function dueLabel(entry: { dueOn: string; dueTime: string | null }, today: string): string {
  const diff = daysBetween(today, entry.dueOn);
  if (diff < 0) return `${-diff} day${diff === -1 ? '' : 's'} late`;
  if (diff === 0) return entry.dueTime || 'Today';
  if (diff === 1) return entry.dueTime ? `Tomorrow ${entry.dueTime}` : 'Tomorrow';
  const date = new Date(`${entry.dueOn}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
  return entry.dueTime ? `${date}, ${entry.dueTime}` : date;
}

// ── Going quiet ──────────────────────────────────────────────────────────────

export const QUIET_DAYS = 14;

export type QuietInput = { stage: CrmStage; lastNoteAt: string | null; createdAt: string; ownerUserId?: string | null };

/**
 * Days since anyone wrote about them, or null when they are closed (Lost,
 * Passed, Ended) or not quiet yet. A New person nobody looks after yet (came in
 * from the app, the waitlist or the feedback form) is not "quiet": nothing has
 * started, and the waitlist alone would fill the list.
 */
export function quietDays(person: QuietInput, now: Date = new Date()): number | null {
  if (!isOpenStage(person.stage) || person.stage === 'paying' || person.stage === 'committed') return null;
  if (person.stage === 'new' && person.ownerUserId === null) return null;
  const last = Date.parse(person.lastNoteAt || person.createdAt);
  if (Number.isNaN(last)) return null;
  const days = Math.floor((now.getTime() - last) / DAY_MS);
  return days >= QUIET_DAYS ? days : null;
}

// ── The board ────────────────────────────────────────────────────────────────

export function boardColumns<T extends { kind: CrmKind; stage: CrmStage }>(
  people: T[],
  kind: CrmKind
): Array<{ stage: CrmStage; people: T[] }> {
  return STAGES_BY_KIND[kind].map((stage) => ({
    stage,
    people: people.filter((person) => person.kind === kind && person.stage === stage),
  }));
}

// ── The round ────────────────────────────────────────────────────────────────

export type RoundSettings = { label: string; targetUsd: number };

export const DEFAULT_ROUND: RoundSettings = { label: 'Pre-seed round', targetUsd: 0 };

export function readRound(value: unknown): RoundSettings {
  if (typeof value !== 'object' || value === null) return DEFAULT_ROUND;
  const row = value as Record<string, unknown>;
  const label = typeof row.label === 'string' && row.label.trim() ? row.label.trim().slice(0, 60) : DEFAULT_ROUND.label;
  const target = typeof row.targetUsd === 'number' && Number.isFinite(row.targetUsd) && row.targetUsd >= 0 ? row.targetUsd : 0;
  return { label, targetUsd: Math.min(target, 1e10) };
}

export function roundTotals(
  investors: Array<{ kind: CrmKind; stage: CrmStage; amountUsd: number | null }>,
  targetUsd: number
): { committedUsd: number; committedCount: number; diligenceUsd: number; percent: number } {
  let committedUsd = 0;
  let committedCount = 0;
  let diligenceUsd = 0;
  for (const person of investors) {
    if (person.kind !== 'investor') continue;
    if (person.stage === 'committed') {
      committedCount += 1;
      committedUsd += person.amountUsd || 0;
    } else if (person.stage === 'due_diligence') {
      diligenceUsd += person.amountUsd || 0;
    }
  }
  const percent = targetUsd > 0 ? Math.min(100, Math.round((committedUsd / targetUsd) * 100)) : 0;
  return { committedUsd, committedCount, diligenceUsd, percent };
}

/** "$60k", "$1.2m", "₦90m": short money for cards. */
export function shortMoney(usd: number, currency: 'USD' | 'NGN', ngnPerUsd: number | null): string {
  const value = currency === 'NGN' && ngnPerUsd ? usd * ngnPerUsd : usd;
  const symbol = currency === 'NGN' && ngnPerUsd ? '₦' : '$';
  const abs = Math.abs(value);
  const fmt = (n: number) => (Math.round(n * 10) / 10).toString().replace(/\.0$/, '');
  if (abs >= 1e9) return `${symbol}${fmt(value / 1e9)}bn`;
  if (abs >= 1e6) return `${symbol}${fmt(value / 1e6)}m`;
  if (abs >= 1e3) return `${symbol}${fmt(value / 1e3)}k`;
  return `${symbol}${Math.round(value)}`;
}

// ── Stage moves from the app ─────────────────────────────────────────────────

/**
 * Where a lead moves when their team (same email) is in the app: Trial while
 * the team is trialing, Paying once it pays. Only forward, only for open
 * leads, and never back from Paying. Null means leave them where they are.
 */
export function autoStageFor(kind: CrmKind, stage: CrmStage, teamState: TeamAccessState | null): CrmStage | null {
  if (kind !== 'lead' || !teamState || !isOpenStage(stage)) return null;
  const target: CrmStage | null =
    teamState === 'paid' ? 'paying' : teamState === 'trial' || teamState === 'grace' ? 'trial' : null;
  if (!target) return null;
  return stageRank('lead', target) > stageRank('lead', stage) ? target : null;
}

// ── Same person twice ────────────────────────────────────────────────────────

export type MergeCandidate = { a: string; b: string; why: 'email' | 'phone' };

/** Pairs that share an email or phone, minus pairs the team said are different people. */
export function findDuplicates(
  people: Array<{ id: string; email: string | null; phone: string | null }>,
  dismissed: ReadonlySet<string>
): MergeCandidate[] {
  const out: MergeCandidate[] = [];
  const seen = new Set<string>();
  const add = (x: string, y: string, why: 'email' | 'phone') => {
    const [a, b] = x < y ? [x, y] : [y, x];
    const key = `${a}:${b}`;
    if (seen.has(key) || dismissed.has(key)) return;
    seen.add(key);
    out.push({ a, b, why });
  };
  for (const field of ['email', 'phone'] as const) {
    const first = new Map<string, string>();
    for (const person of people) {
      const value = person[field];
      if (!value) continue;
      const other = first.get(value);
      if (other) add(other, person.id, field);
      else first.set(value, person.id);
    }
  }
  return out;
}

export const pairKey = (x: string, y: string): string => (x < y ? `${x}:${y}` : `${y}:${x}`);

// ── 8am reminder ─────────────────────────────────────────────────────────────

/** Monday to Friday in Lagos. */
export function isLagosWeekday(now: Date = new Date()): boolean {
  const day = new Date(now.getTime() + LAGOS_OFFSET_MS).getUTCDay();
  return day >= 1 && day <= 5;
}

/** The push for one person, or null when nothing of theirs is due. */
export function reminderFor(
  followups: FollowupRow[],
  userId: string,
  today: string,
  personName: (personId: string) => string
): { title: string; body: string; count: number } | null {
  const { mine } = buildToday(followups, userId, today);
  if (!mine.length) return null;
  const first = mine.find((row) => row.lateDays === 0) || mine[0];
  const name = personName(first.personId);
  const lead = `${first.title}${name && !first.title.includes(name.split(' ')[0]) ? ` (${name})` : ''}`;
  const rest = mine.length - 1;
  return {
    count: mine.length,
    title: `${mine.length} follow-up${mine.length === 1 ? '' : 's'} today`,
    body: rest ? `${lead}, and ${rest} more` : lead,
  };
}

/** Two letters for an avatar. */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return ((parts[0][0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : parts[0][1] || '')).toUpperCase();
}
