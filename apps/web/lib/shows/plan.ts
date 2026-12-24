// Keeping a show's prep tasks in step with its facts (#1623). Pure, so the
// rules are tested: what to add, what to re-date, what to cancel.

import {
  SHOW_CAREER_STAGES,
  SHOW_CROWDS,
  SHOW_ROOMS,
  SHOW_SETUPS,
  SHOW_SLOTS,
  SHOW_STYLES,
  buildPrepPlan,
  type PlannedStep,
  type ShowFacts,
} from './playbook';

/** A prep task already on the show, found by the step id in its metadata. */
export type ExistingStep = { taskId: string; stepId: string; status: string; dueDate: string | null };

export type PlanSync = {
  insert: PlannedStep[];
  /** Open tasks whose day moved (the show was rescheduled, or the facts changed). */
  redate: { taskId: string; dueDate: string }[];
  /** Open tasks for steps that no longer fit (the show is now a backing-track set). */
  cancel: string[];
};

const CLOSED = new Set(['done', 'cancelled']);

/**
 * Done work is never touched. An open task for a step still in the plan moves
 * to the step's new day; an open task for a step that left the plan is
 * cancelled; a step with no task yet is added, unless one was finished before
 * (a done task for the same step counts as that step).
 */
export function decidePlanSync(existing: readonly ExistingStep[], planned: readonly PlannedStep[]): PlanSync {
  const byStep = new Map<string, ExistingStep[]>();
  for (const row of existing) byStep.set(row.stepId, [...(byStep.get(row.stepId) ?? []), row]);
  const plannedIds = new Set(planned.map((s) => s.id));

  const insert: PlannedStep[] = [];
  const redate: PlanSync['redate'] = [];
  for (const step of planned) {
    const rows = byStep.get(step.id) ?? [];
    if (rows.length === 0) {
      insert.push(step);
      continue;
    }
    for (const row of rows) {
      if (CLOSED.has(row.status)) continue;
      if (row.dueDate !== step.dueDate) redate.push({ taskId: row.taskId, dueDate: step.dueDate });
    }
  }
  const cancel = existing
    .filter((row) => !plannedIds.has(row.stepId) && !CLOSED.has(row.status))
    .map((row) => row.taskId);
  return { insert, redate, cancel };
}

/** The plan for a show's stored details, or null when it has no day yet. */
export function planForDetails(details: Record<string, unknown>, today: string): PlannedStep[] | null {
  const day = typeof details.show_date === 'string' ? details.show_date : null;
  if (!day) return null;
  return buildPrepPlan(factsFromDetails(details), day, today);
}

/** Whether saving these details calls for a new look at the plan. The venue
 *  alone does not: it follows the show's name (form.ts), and re-planning for a
 *  corrected typo would cancel overdue steps and undo days the team moved. */
export function changesPlan(patch: Record<string, unknown>): boolean {
  return Object.keys(patch).some((key) => key !== 'venue');
}

/** The facts as the playbook reads them, from stored details. A value that
 *  is not one of the playbook's own answers counts as unanswered. */
export function factsFromDetails(details: Record<string, unknown>): ShowFacts {
  const pick = <T extends string>(key: string, allowed: readonly T[]): T | null => {
    const value = details[key];
    return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : null;
  };
  return {
    stage: pick('career_stage', SHOW_CAREER_STAGES),
    style: pick('style', SHOW_STYLES),
    room: pick('room', SHOW_ROOMS),
    crowd: pick('crowd', SHOW_CROWDS),
    slot: pick('slot', SHOW_SLOTS),
    setup: pick('setup', SHOW_SETUPS),
    setMinutes: typeof details.set_minutes === 'number' ? details.set_minutes : null,
  };
}

/** A task's due day (YYYY-MM-DD, Lagos) from its stored timestamp. */
export function dueDay(value: string | null): string | null {
  if (!value) return null;
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) return null;
  return new Date(ms + 3_600_000).toISOString().slice(0, 10);
}

/** The stored due time for a day: 9am in Lagos. */
export function dueAt(day: string): string {
  return `${day}T09:00:00+01:00`;
}
