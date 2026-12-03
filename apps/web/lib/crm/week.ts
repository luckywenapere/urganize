// "This week" for the Monday review (#1485, mock crm-founder-view screen 7). Pure, no IO.
//
// Moves come from crm_stage_moves, which the database writes on every stage
// change. A person's week is read NET: the stage they were in when the week
// began against the stage they ended it in, so a move that was undone the same
// week counts for nothing. People who arrived during the week (inserted, so
// their first move has no "from") are new leads, not moves.

import { quietDays } from './views';
import { CRM_SOURCES, isOpenStage, stageRank, type CrmSource, type CrmStage, type LeadType } from './stages';

const DAY_MS = 24 * 60 * 60 * 1000;
const LAGOS_OFFSET_MS = 60 * 60 * 1000; // UTC+1, no daylight saving.
const STAY_WINDOW_DAYS = 30;
const DROP_WINDOW_DAYS = 60;
/** Too fresh to call a drop: someone who reached a stage this week has not had time to move on. */
const DROP_GRACE_DAYS = 7;
const DROP_MIN_REACHED = 3;

export type WeekPerson = {
  id: string;
  name: string;
  kind: string;
  stage: CrmStage;
  leadType: LeadType | null;
  source: CrmSource | null;
  ownerUserId: string | null;
  createdAt: string;
  lastNoteAt: string | null;
  closedReason: string | null;
};

export type WeekMove = { personId: string; fromStage: CrmStage | null; toStage: CrmStage; movedAt: string };

/** Monday 00:00 in Lagos, as an ISO time, for the week holding `at`. */
export function weekStartFor(at: Date): string {
  const lagos = new Date(at.getTime() + LAGOS_OFFSET_MS);
  const sinceMonday = (lagos.getUTCDay() + 6) % 7;
  const mondayLagos = Date.UTC(lagos.getUTCFullYear(), lagos.getUTCMonth(), lagos.getUTCDate() - sinceMonday);
  return new Date(mondayLagos - LAGOS_OFFSET_MS).toISOString();
}

export function addDays(iso: string, days: number): string {
  return new Date(Date.parse(iso) + days * DAY_MS).toISOString();
}

/** A week start sent by the browser, cleaned: must be a Monday 00:00 Lagos, not in the future. */
export function cleanWeekStart(raw: unknown, now: Date): string {
  const current = weekStartFor(now);
  if (typeof raw !== 'string' || !Number.isFinite(Date.parse(raw))) return current;
  const start = weekStartFor(new Date(raw));
  return start > current ? current : start;
}

export type WeekMoveRow = { personId: string; name: string; ownerUserId: string | null; from: CrmStage; to: CrmStage; at: string; forward: boolean };

export type WeekNumbers = {
  newLeads: number;
  bySource: Array<{ source: CrmSource | null; count: number }>;
  forward: number;
  back: number;
  moves: WeekMoveRow[];
  trialsStarted: number;
  becamePaying: string[];
  lost: Array<{ personId: string; reason: string | null }>;
};

const LEAD_PATH: readonly CrmStage[] = ['new', 'talking', 'demo_booked', 'trial', 'paying'];
const rank = (stage: CrmStage): number => stageRank('lead', stage);

function movesByPerson(moves: WeekMove[]): Map<string, WeekMove[]> {
  const out = new Map<string, WeekMove[]>();
  for (const move of [...moves].sort((a, b) => a.movedAt.localeCompare(b.movedAt))) {
    const list = out.get(move.personId) || [];
    list.push(move);
    out.set(move.personId, list);
  }
  return out;
}

/** The numbers for one week [start, end). Leads only. */
export function weekNumbers(people: WeekPerson[], moves: WeekMove[], start: string, end: string): WeekNumbers {
  const leads = people.filter((person) => person.kind === 'lead');
  const byPerson = movesByPerson(moves);

  const arrived = leads.filter((person) => person.createdAt >= start && person.createdAt < end);
  const sourceCounts = new Map<CrmSource | null, number>();
  for (const person of arrived) sourceCounts.set(person.source, (sourceCounts.get(person.source) || 0) + 1);
  const bySource = [...CRM_SOURCES, null]
    .map((source) => ({ source, count: sourceCounts.get(source) || 0 }))
    .filter((row) => row.count > 0)
    .sort((a, b) => b.count - a.count);

  const rows: WeekMoveRow[] = [];
  let trialsStarted = 0;
  const becamePaying: string[] = [];
  const lost: WeekNumbers['lost'] = [];
  for (const person of leads) {
    const list = byPerson.get(person.id) || [];
    const inWeek = list.filter((move) => move.movedAt >= start && move.movedAt < end);
    if (!inWeek.length) continue;
    const before = list.filter((move) => move.movedAt < start);
    const from: CrmStage | null = before.length ? before[before.length - 1].toStage : inWeek[0].fromStage;
    if (from === null) continue; // Arrived this week: a new lead, not a move.
    const to = inWeek[inWeek.length - 1].toStage;
    if (from === to) continue;
    const forward = isOpenStage(to) && rank(to) > rank(from);
    rows.push({ personId: person.id, name: person.name, ownerUserId: person.ownerUserId, from, to, at: inWeek[inWeek.length - 1].movedAt, forward });
    if (inWeek.some((move) => move.toStage === 'trial') && rank(from) < rank('trial') && from !== 'lost' && (to === 'trial' || to === 'paying')) trialsStarted += 1;
    if (to === 'paying') becamePaying.push(person.id);
    if (to === 'lost') lost.push({ personId: person.id, reason: person.closedReason });
  }
  rows.sort((a, b) => a.at.localeCompare(b.at));
  return {
    newLeads: arrived.length,
    bySource,
    forward: rows.filter((row) => row.forward).length,
    back: rows.filter((row) => !row.forward).length,
    moves: rows,
    trialsStarted,
    becamePaying,
    lost,
  };
}

/** Leads gone quiet, by the CRM's one rule (views.quietDays), longest quiet first. */
export function quietLeads(people: WeekPerson[], now: Date): Array<{ person: WeekPerson; days: number }> {
  return people
    .filter((person) => person.kind === 'lead')
    .map((person) => ({ person, days: quietDays(person, now) }))
    .filter((row): row is { person: WeekPerson; days: number } => row.days !== null)
    .sort((a, b) => b.days - a.days);
}

export type FunnelStep = { stage: CrmStage; open: number; medianDays: number | null };

/** Open leads in each stage now, and the middle wait in that stage over the last 30 days. */
export function funnel(people: WeekPerson[], moves: WeekMove[], now: Date): FunnelStep[] {
  const byPerson = movesByPerson(moves);
  const since = now.getTime() - STAY_WINDOW_DAYS * DAY_MS;
  const stays = new Map<CrmStage, number[]>();
  for (const list of byPerson.values()) {
    for (let i = 0; i < list.length - 1; i += 1) {
      const left = Date.parse(list[i + 1].movedAt);
      if (left < since || left > now.getTime()) continue;
      const days = (left - Date.parse(list[i].movedAt)) / DAY_MS;
      const bucket = stays.get(list[i].toStage) || [];
      bucket.push(days);
      stays.set(list[i].toStage, bucket);
    }
  }
  const leads = people.filter((person) => person.kind === 'lead');
  return LEAD_PATH.map((stage) => ({
    stage,
    open: leads.filter((person) => person.stage === stage).length,
    medianDays: stage === 'paying' ? null : median(stays.get(stage) || []),
  }));
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const value = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return Math.round(value);
}

export type Drop = { from: CrmStage; to: CrmStage; reached: number; movedOn: number };

/**
 * The step where the fewest leads move on: of the leads who reached a stage in
 * the last 60 days (and at least a week ago), how many later reached a stage
 * further along. Needs 3 or more to say anything.
 */
export function biggestDrop(people: WeekPerson[], moves: WeekMove[], now: Date): Drop | null {
  const leadIds = new Set(people.filter((person) => person.kind === 'lead').map((person) => person.id));
  const byPerson = movesByPerson(moves.filter((move) => leadIds.has(move.personId)));
  const from = now.getTime() - DROP_WINDOW_DAYS * DAY_MS;
  const until = now.getTime() - DROP_GRACE_DAYS * DAY_MS;
  let worst: Drop | null = null;
  for (let i = 0; i < LEAD_PATH.length - 1; i += 1) {
    const stage = LEAD_PATH[i];
    let reached = 0;
    let movedOn = 0;
    for (const list of byPerson.values()) {
      const entry = list.find((move) => move.toStage === stage && Date.parse(move.movedAt) >= from && Date.parse(move.movedAt) <= until);
      if (!entry) continue;
      reached += 1;
      if (list.some((move) => move.movedAt > entry.movedAt && isOpenStage(move.toStage) && rank(move.toStage) > rank(stage))) movedOn += 1;
    }
    if (reached < DROP_MIN_REACHED) continue;
    const drop: Drop = { from: stage, to: LEAD_PATH[i + 1], reached, movedOn };
    if (!worst || movedOn / reached < worst.movedOn / worst.reached || (movedOn / reached === worst.movedOn / worst.reached && reached > worst.reached)) worst = drop;
  }
  return worst;
}

/** Paying leads now, by where they came from. */
export function payingBySource(people: WeekPerson[]): Array<{ source: CrmSource | null; count: number }> {
  const counts = new Map<CrmSource | null, number>();
  for (const person of people) if (person.kind === 'lead' && person.stage === 'paying') counts.set(person.source, (counts.get(person.source) || 0) + 1);
  return [...counts.entries()].map(([source, count]) => ({ source, count })).sort((a, b) => b.count - a.count);
}
