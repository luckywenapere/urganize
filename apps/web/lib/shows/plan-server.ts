// Writes a show's prep plan as project tasks (#1623). Called after a show's
// details are saved. Safe to run again: it only adds what is missing, moves
// what moved and cancels what no longer fits (lib/shows/plan.ts).

import type { Db, TableInsert } from '@/lib/supabase/database';
import { lagosToday } from '@/lib/next-records';
import { PREP_STEPS } from './playbook';
import { decidePlanSync, dueAt, dueDay, planForDetails, type ExistingStep } from './plan';

const PLAN_KEY = 'show_plan';

type Row = Record<string, unknown>;

function stepIdOf(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== 'object') return null;
  const plan = (metadata as Row)[PLAN_KEY];
  if (!plan || typeof plan !== 'object') return null;
  const step = (plan as Row).step;
  return typeof step === 'string' ? step : null;
}

export async function syncShowPlan(
  admin: Db,
  input: { workspaceId: string; recordId: string; userId: string; details: Record<string, unknown> }
): Promise<void> {
  const planned = planForDetails(input.details, lagosToday());
  if (!planned) return;

  const { data, error } = await admin
    .from('tasks')
    .select('id,status,due_date,metadata')
    .eq('workspace_id', input.workspaceId)
    .eq('record_id', input.recordId);
  if (error) {
    console.error('[shows] could not read the prep plan:', error.message);
    return;
  }
  const existing: ExistingStep[] = [];
  for (const row of (data ?? []) as Row[]) {
    const stepId = stepIdOf(row.metadata);
    if (!stepId) continue;
    existing.push({ taskId: String(row.id), stepId, status: String(row.status), dueDate: dueDay((row.due_date as string | null) ?? null) });
  }

  const sync = decidePlanSync(existing, planned);
  const now = new Date().toISOString();

  if (sync.insert.length > 0) {
    const order = new Map(PREP_STEPS.map((s, i) => [s.id, i]));
    const rows = sync.insert.map(
      (step): TableInsert<'tasks'> => ({
        workspace_id: input.workspaceId,
        record_id: input.recordId,
        release_id: null,
        created_by: input.userId,
        assigned_to_user_id: input.userId,
        title: step.title,
        status: 'todo',
        priority: 'none',
        state: 'idea',
        dependencies: [],
        auto_generated: true,
        due_date: dueAt(step.dueDate),
        metadata: { [PLAN_KEY]: { step: step.id, position: order.get(step.id) ?? 0 } },
        updated_at: now,
      })
    );
    const added = await admin.from('tasks').insert(rows);
    if (added.error) console.error('[shows] could not add the prep plan:', added.error.message);
  }
  for (const move of sync.redate) {
    const moved = await admin
      .from('tasks')
      .update({ due_date: dueAt(move.dueDate), updated_at: now })
      .eq('id', move.taskId)
      .eq('workspace_id', input.workspaceId)
      .not('status', 'in', '(done,cancelled)');
    if (moved.error) console.error('[shows] could not move a prep step:', moved.error.message);
  }
  if (sync.cancel.length > 0) {
    const cancelled = await admin
      .from('tasks')
      .update({ status: 'cancelled', updated_at: now })
      .in('id', sync.cancel)
      .eq('workspace_id', input.workspaceId)
      .not('status', 'in', '(done,cancelled)');
    if (cancelled.error) console.error('[shows] could not cancel a prep step:', cancelled.error.message);
  }
}
