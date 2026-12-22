import { NextRequest, NextResponse } from 'next/server';
import { finishedStatusOf } from '@/lib/home/team-feed';
import { guestMayChangeTask } from '@/lib/brief-guests';
import {
  TASK_ATTACHMENTS_TABLE,
  TASK_ATTACHMENTS_BUCKET,
  buildReadOnlyResponse,
  buildTaskSchemaResponse,
  createTaskNotification,
  ensureTaskAccess,
  hasTaskThreadAccess,
  isReadOnlyWorkspaceMember,
  loadTaskDetail,
  logTaskActivity,
  readTemplateTaskId,
  requireAuthenticatedAdmin,
  requireAuthenticatedAdminOrInternal,
  isTaskSchemaMissingError,
  type TaskRow,
} from '@/lib/tasks-server';
import { TaskService } from '@/lib/services/task-service';
import { withPlanKey } from '@/lib/plan-focus';
import { isRolloutPhase, withTaskPhase, type RolloutPhase } from '@/lib/rollout-phases';
import { isEditorialPitchTask } from '@/lib/editorial-pitch';
import { afterResponse } from '@/lib/after-response';
import { loadPitchBlocker } from '@/lib/editorial-pitch-server';
import { ASSIGN_OUTSIDE_TEAM_MESSAGE, isTeamAssignee } from '@/lib/task-assignee-server';
import {
  captureServerAnalyticsEvent,
  createPostHogEvent,
  createServerPostHogClient,
  shutdownServerAnalytics,
} from '@/lib/posthog';
import { completedAtPatch } from '@/lib/task-completed-at';
import { completionNeedsBlockerCheck, decideTaskStatusChange } from '@/lib/task-status-gate';

// Allowed PATCH body fields → tasks-table column names. The route is the API
// boundary that translates camelCase client payloads into snake_case columns
// and rejects anything not on this list. Keeps the dual `assigned_to` /
// `assigned_to_user_id` ambiguity out of the wire format: only
// `assigned_to_user_id` is writable in v1.
const TASK_PATCH_FIELD_MAP: Record<string, string> = {
  title: 'title',
  description: 'description',
  status: 'status',
  priority: 'priority',
  dueDate: 'due_date',
  due_date: 'due_date',
  assignedToUserId: 'assigned_to_user_id',
  assigned_to_user_id: 'assigned_to_user_id',
  dependencies: 'dependencies',
  position: 'position',
  state: 'state',
  releaseId: 'release_id',
  release_id: 'release_id',
  groupId: 'group_id',
  group_id: 'group_id',
  requirement: 'requirement',
  groupName: 'group_name',
  group_name: 'group_name',
  groupColor: 'group_color',
  group_color: 'group_color',
};

function mapTaskPatchBody(body: unknown): { updates: Record<string, unknown> } | { error: string } {
  if (!body || typeof body !== 'object') {
    return { error: 'Request body must be a JSON object.' };
  }

  const updates: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
    const column = TASK_PATCH_FIELD_MAP[key];
    if (!column) {
      return { error: `Unknown field: ${key}` };
    }
    updates[column] = value;
  }

  return { updates };
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedAdmin(request);
  if ('error' in auth) return auth.error;

  const { adminClient } = auth;

  const { id } = await context.params;

  try {
    const access = await ensureTaskAccess(adminClient, id, auth.user);
    if ('error' in access) return access.error;

    // ensureTaskAccess already fetched the row — hydrate from it instead of
    // re-selecting the same task. Comments are narrower than general task
    // visibility (Release & Task Chat) — see hasTaskThreadAccess.
    const task = await loadTaskDetail(adminClient, access.task, auth.user.id, {
      includeComments: hasTaskThreadAccess(access.task, access.access, auth.user.id),
    });
    return NextResponse.json({ task });
  } catch (error) {
    if (isTaskSchemaMissingError(error)) return buildTaskSchemaResponse();
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not load task.' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  // *OrInternal: the Chappi/MCP tool layer updates tasks by calling this route
  // internally, so it also accepts the MCP internal actor (URG-183).
  const auth = await requireAuthenticatedAdminOrInternal(request);
  if ('error' in auth) return auth.error;

  const { adminClient } = auth;

  const { id } = await context.params;
  const taskService = new TaskService(adminClient);
  const posthogServer = createServerPostHogClient();

  try {
    const access = await ensureTaskAccess(adminClient, id, auth.user);
    if ('error' in access) return access.error;

    let body: unknown = await request.json();

    // Guests are read-only (founder decision, 2026-07-23), with one exception
    // (Oyin, 31 Oct 2026, #897): the status of an activity assigned to them.
    if (
      isReadOnlyWorkspaceMember(access.access, access.task.workspace_id) &&
      !guestMayChangeTask({ body, assignedTo: access.task.assigned_to_user_id ?? null, userId: auth.user.id })
    ) {
      return buildReadOnlyResponse();
    }
    // `planKey` (URG-258) pins a task to the rollout's short main list, or
    // tucks it behind "Show all". It is not a column: it lives at
    // metadata.planner.key, so it is merged into the row's own metadata here
    // rather than added to the field map, which would let a caller overwrite
    // the whole metadata object.
    let planKey: boolean | undefined;
    if (body && typeof body === 'object' && 'planKey' in body) {
      const { planKey: rawPlanKey, ...rest } = body as Record<string, unknown>;
      if (typeof rawPlanKey !== 'boolean') {
        return NextResponse.json({ error: 'planKey must be true or false.' }, { status: 400 });
      }
      planKey = rawPlanKey;
      body = rest;
    }
    // `phase` (URG-292) is the same shape: it lives at metadata.phase, and
    // null clears it so the task's phase follows its date again.
    let phase: RolloutPhase | null | undefined;
    if (body && typeof body === 'object' && 'phase' in body) {
      const { phase: rawPhase, ...rest } = body as Record<string, unknown>;
      if (rawPhase !== null && !isRolloutPhase(rawPhase)) {
        return NextResponse.json(
          { error: 'phase must be pre_release, release, post_release or null.' },
          { status: 400 }
        );
      }
      phase = rawPhase;
      body = rest;
    }
    const mapped = mapTaskPatchBody(body);
    if ('error' in mapped) {
      return NextResponse.json({ error: mapped.error }, { status: 400 });
    }
    if (planKey !== undefined) {
      mapped.updates.metadata = withPlanKey(access.task.metadata, planKey);
    }
    if (phase !== undefined) {
      mapped.updates.metadata = withTaskPhase(mapped.updates.metadata ?? access.task.metadata, phase);
    }

    // Validate the assignee belongs to the task's workspace. null is allowed
    // (unassignment); absent field is skipped. A user qualifies as either an
    // active workspace_members row OR the workspace owner.
    if (typeof mapped.updates.assigned_to_user_id === 'string') {
      const allowed = await isTeamAssignee(
        adminClient,
        access.task.workspace_id,
        mapped.updates.assigned_to_user_id
      );
      if (!allowed) {
        return NextResponse.json({ error: ASSIGN_OUTSIDE_TEAM_MESSAGE }, { status: 400 });
      }
    }

    // Spotify takes a pitch only after the distributor has delivered, so the
    // pitch cannot be marked done while the distribution order is still open.
    // This is the only task the route guards: it deliberately enforces nothing
    // else about order. The client checks the same rule first, so this is the
    // backstop for the status dropdown and for anything calling the API.
    if (
      mapped.updates.status === 'done' &&
      isEditorialPitchTask(readTemplateTaskId(access.task.metadata))
    ) {
      const blocker = await loadPitchBlocker(adminClient, access.task);
      if (blocker) {
        return NextResponse.json({ error: blocker }, { status: 409 });
      }
    }

    const previousAssigneeUserId = access.task.assigned_to_user_id;
    const previousStatus = access.task.status;

    // The status gate (#1408): the status menu, the API, MCP and UrgAns all
    // finish a task through here, so the checkbox's blocker rule lives here too.
    // The graph is only read for a move into done; every other edit pays nothing.
    if ('status' in mapped.updates) {
      // A task outside any rollout has no dependency graph to hold it up.
      const blocker =
        access.task.release_id && completionNeedsBlockerCheck(previousStatus, mapped.updates.status)
          ? await taskService.getCompletionBlocker(access.task.release_id, id, auth.user.id)
          : null;
      const decision = decideTaskStatusChange({
        from: previousStatus,
        to: mapped.updates.status,
        blocker,
      });
      if (!decision.ok) {
        return NextResponse.json({ error: decision.message, reason: decision.reason }, { status: decision.status });
      }
    }

    // When it was ticked (URG-369): stamp completed_at on the way into done and
    // clear it on undo, so "Activities ticked" can stop guessing from updated_at.
    const completion = completedAtPatch(previousStatus, mapped.updates.status);
    if (completion) Object.assign(mapped.updates, completion);

    // Activation timing: fire time_to_first_completed_task once per account,
    // on the first transition into 'done' of any task assigned to this user.
    // The count runs BEFORE the update below, so 0 means this is the first.
    // (Template instantiation assigns every generated task to the release
    // owner, so "assigned to me + done" is the right first-completion proxy.)
    let isFirstCompletion = false;
    if (mapped.updates.status === 'done' && previousStatus !== 'done') {
      const priorDoneCountResult = await adminClient
        .from('tasks')
        .select('id', { count: 'exact', head: true })
        .eq('assigned_to_user_id', auth.user.id)
        .eq('status', 'done');
      isFirstCompletion = !priorDoneCountResult.error && priorDoneCountResult.count === 0;
    }

    // updateTask returns the fresh post-update row via .select() — hydrate
    // from that instead of a third select of the same task. (access.task
    // would be STALE here; it predates the update.)
    const updatedRow = await taskService.updateTask(id, auth.user.id, mapped.updates);

    // Who changed the activity (2026-10-02). Nothing else records it: tasks
    // carries no editor column, and the scoreboard's "weekly active team" (2 or
    // more members did something, updating a task being the strategy doc's
    // first example) cannot be counted without it. task_activity has had no
    // reader on screen since the feed was removed 2026-07-23, so this changes
    // nothing anyone sees. Fire-and-forget: a lost log row must never fail an
    // update that already succeeded.
    afterResponse('task update record', () =>
      logTaskActivity(adminClient, {
        taskId: id,
        actorId: auth.user.id,
        message: 'Updated the activity',
        // The new status too, so "finished" on Home's team feed is exact (#1621).
        metadata: { kind: 'update', fields: Object.keys(mapped.updates), ...finishedStatusOf(mapped.updates) },
      })
    );

    const task = updatedRow
      ? await loadTaskDetail(adminClient, updatedRow as TaskRow, auth.user.id, {
          includeComments: hasTaskThreadAccess(updatedRow as TaskRow, access.access, auth.user.id),
        })
      : await taskService.getTaskById(id, auth.user.id);

    // Notification types defined for these two events but never fired
    // anywhere until now — see lib/tasks.ts's NOTIFICATION_TYPE_OPTIONS and
    // getNotificationMessage, which already had copy for both. Fire-and-forget:
    // a notification failure shouldn't fail a task update that already
    // succeeded (createTaskNotification swallows its own errors internally).
    const nextAssigneeUserId =
      typeof mapped.updates.assigned_to_user_id === 'string'
        ? mapped.updates.assigned_to_user_id
        : null;
    if (
      nextAssigneeUserId &&
      nextAssigneeUserId !== previousAssigneeUserId &&
      nextAssigneeUserId !== auth.user.id
    ) {
      afterResponse('task assigned notification', () =>
        createTaskNotification(adminClient, {
          userId: nextAssigneeUserId,
          type: 'task_assigned',
          taskId: id,
          actorId: auth.user.id,
        })
      );
    }

    if (
      typeof mapped.updates.status === 'string' &&
      mapped.updates.status !== previousStatus
    ) {
      // Notify whoever the task is assigned to now (or was, if this same
      // request also cleared the assignee) — not the actor themself.
      const notifyUserId = nextAssigneeUserId ?? previousAssigneeUserId;
      if (notifyUserId && notifyUserId !== auth.user.id) {
        afterResponse('task status notification', () =>
          createTaskNotification(adminClient, {
            userId: notifyUserId,
            type: 'task_status_changed',
            taskId: id,
            actorId: auth.user.id,
          })
        );
      }
    }

    if (isFirstCompletion) {
      const signupMs = new Date(auth.user.created_at || '').getTime();
      if (Number.isFinite(signupMs)) {
        captureServerAnalyticsEvent(
          posthogServer,
          auth.user.id,
          createPostHogEvent('time_to_first_completed_task', {
            seconds_since_signup: Math.max(0, Math.round((Date.now() - signupMs) / 1000)),
          })
        );
      }
    }

    return NextResponse.json({ task });
  } catch (error) {
    if (isTaskSchemaMissingError(error)) return buildTaskSchemaResponse();
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not update task.' },
      { status: 500 }
    );
  } finally {
    await shutdownServerAnalytics(posthogServer);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedAdmin(request);
  if ('error' in auth) return auth.error;

  const { adminClient } = auth;

  const { id } = await context.params;
  const taskService = new TaskService(adminClient);

  try {
    const access = await ensureTaskAccess(adminClient, id, auth.user);
    if ('error' in access) return access.error;

    // Guests are read-only (founder decision, 2026-07-23).
    if (isReadOnlyWorkspaceMember(access.access, access.task.workspace_id)) {
      return buildReadOnlyResponse();
    }

    // Clean up attachments
    const attachmentResult = await adminClient
      .from(TASK_ATTACHMENTS_TABLE)
      .select('id,storage_path')
      .eq('task_id', id);

    if (!attachmentResult.error && Array.isArray(attachmentResult.data)) {
      const storagePaths = attachmentResult.data
        .map((attachment) => String(attachment.storage_path || '').trim())
        .filter(Boolean);

      if (storagePaths.length) {
        await adminClient.storage.from(TASK_ATTACHMENTS_BUCKET).remove(storagePaths);
      }
    }

    await taskService.deleteTask(id, access.task.workspace_id);

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (isTaskSchemaMissingError(error)) return buildTaskSchemaResponse();
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not delete task.' },
      { status: 500 }
    );
  }
}
