import { enumOrUndefined } from '@/lib/supabase/database';
// Core Chappi tools (SERVER-ONLY) — the original twelve, moved here verbatim
// when the registry was split into families. Reads go through the services;
// mutations call the existing REST routes so every side effect (template
// instantiation, assignee validation, notifications) is preserved rather than
// reimplemented — except completion/reopen, which need the dependency cascade
// the PATCH route lacks and so go through TaskService directly.

import { countProgress } from '@/lib/task-progress';
import { describeStatusFacts, type StatusFacts } from '@/lib/release-status';
import { TaskService } from '@/lib/services/task-service';
import { decideTaskOwner } from '@/lib/project-tasks';
import { settingsDeepLink } from '@/lib/settings-nav';
import { listVisibleReleases } from '../release-scope';
import { assistantReleaseStatus } from '../release-status';
import type { ChappiClientAction } from '../types';
import {
  argBoolean,
  argString,
  argStringArray,
  callInternalApi,
  compactTask,
  fail,
  isFlagGateOff,
  type ChappiTool,
} from './shared';
import { isTaskClosed } from '@/types/tasks';

export const CORE_TOOLS: ChappiTool[] = [
  {
    name: 'list_releases',
    kind: 'read',
    level: 'read',
    description: "List all of the user's rollouts with status and date.",
    inputSchema: { type: 'object', properties: {} },
    execute: async (ctx) => {
      const releases = await listVisibleReleases(ctx);
      const data = releases.map((r) => ({
        id: r.id,
        title: r.title,
        artist: r.artistName,
        // The release date alone decides here: no activities are loaded for a list.
        status: assistantReleaseStatus(r, null),
        releaseDate: r.releaseDate,
      }));
      return { ok: true, summary: `Found ${data.length} rollout(s).`, data };
    },
  },
  {
    name: 'get_release',
    kind: 'read',
    level: 'read',
    description: 'Get one rollout and its tasks by rollout id.',
    inputSchema: {
      type: 'object',
      properties: { releaseId: { type: 'string', description: 'The rollout id.' } },
      required: ['releaseId'],
    },
    execute: async (ctx, args) => {
      const releaseId = argString(args, 'releaseId');
      if (!releaseId) return fail('releaseId is required.');
      const releases = await listVisibleReleases(ctx);
      const release = releases.find((r) => r.id === releaseId);
      if (!release) return fail('That rollout was not found on your team.');
      const tasks = await new TaskService(ctx.adminClient).getTasksForUser(
        ctx.user.id,
        ctx,
        { releaseId }
      );
      // Cancelled work is out of both numbers (URG-389).
      const { done, total } = countProgress(tasks);
      return {
        ok: true,
        summary: `${release.title}: ${done}/${total} tasks done.`,
        data: {
          release: {
            id: release.id,
            title: release.title,
            artist: release.artistName,
            status: assistantReleaseStatus(release, { done, total }),
            releaseDate: release.releaseDate,
          },
          tasks: tasks.map(compactTask),
        },
      };
    },
  },
  {
    name: 'list_tasks',
    kind: 'read',
    level: 'read',
    description: 'List tasks, optionally filtered by rollout, status, or priority.',
    inputSchema: {
      type: 'object',
      properties: {
        releaseId: { type: 'string' },
        status: { type: 'string', description: 'e.g. todo, in_progress, done, locked' },
        priority: { type: 'string', description: 'none, low, medium, high' },
      },
    },
    execute: async (ctx, args) => {
      const tasks = await new TaskService(ctx.adminClient).getTasksForUser(
        ctx.user.id,
        ctx,
        {
          releaseId: argString(args, 'releaseId') || undefined,
          // Unknown values are dropped, not sent on to the enum column.
          status: enumOrUndefined('task_status', argString(args, 'status')),
          priority: enumOrUndefined('task_priority', argString(args, 'priority')),
        }
      );
      return { ok: true, summary: `Found ${tasks.length} task(s).`, data: tasks.map(compactTask) };
    },
  },
  {
    name: 'get_dashboard',
    kind: 'read',
    level: 'read',
    description:
      "Get a high-level snapshot: rollout count, task counts by state, and today's suggested focus task.",
    inputSchema: { type: 'object', properties: {} },
    execute: async (ctx) => {
      const releases = await listVisibleReleases(ctx);
      const tasks = ctx.workspaceIds.length
        ? await new TaskService(ctx.adminClient).getTasksForUser(ctx.user.id, ctx)
        : [];
      const incomplete = tasks.filter((t) => !isTaskClosed(t.status));
      const todayStr = new Date().toISOString().slice(0, 10);
      const overdue = incomplete.find((t) => t.dueDate && t.dueDate < todayStr);
      const dueToday = incomplete.find((t) => t.dueDate === todayStr);
      const focus = overdue || dueToday || incomplete[0] || null;
      return {
        ok: true,
        summary: `${releases.length} rollout(s), ${incomplete.length} open task(s).`,
        data: {
          releaseCount: releases.length,
          openTasks: incomplete.length,
          doneTasks: tasks.length - incomplete.length,
          todaysFocus: focus ? compactTask(focus) : null,
        },
      };
    },
  },
  {
    name: 'create_release',
    kind: 'mutate',
    level: 'auto',
    description:
      "Create a new rollout. Depending on the environment this either generates the rollout task plan from the template straight away, or leaves the rollout ready to be planned. Call this AT MOST ONCE per user request — it is not idempotent.",
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'The rollout title.' },
        releaseDate: { type: 'string', description: 'Optional release date, YYYY-MM-DD.' },
        isTest: {
          type: 'boolean',
          description:
            'A practice rollout to look around with, deletable in one tap. Only when the user asks for a test or a demo — never for real work.',
        },
        from_offer: {
          type: 'boolean',
          description:
            'True only when YOU offered to plan this rollout (the user mentioned an upcoming release and had none for it) and they said yes. Leave it out when they asked for a rollout on their own.',
        },
      },
      required: ['title'],
    },
    execute: async (ctx, args) => {
      const title = argString(args, 'title');
      if (!title) return fail('title is required.');
      const releaseDate = argString(args, 'releaseDate');
      const res = await callInternalApi(ctx, '/api/releases', {
        method: 'POST',
        body: {
          title,
          releaseDate: releaseDate || undefined,
          source: 'chappi',
          // Made because UrgAns offered (lib/rollout-origin.ts), not asked for.
          ...(argBoolean(args, 'from_offer') === true ? { origin: 'hint' } : {}),
          // A test release: the canned one-tap draft, so somebody can look
          // around without the pressure of a real rollout. The route supplies
          // the title, type and date, and refuses isTest when the test path is
          // switched off rather than quietly making an unmarked release with
          // no banner and no way out.
          isTest: argBoolean(args, 'isTest') === true ? true : undefined,
        },
      });
      if (!res.ok) return fail(String(res.body.error || 'Could not create the rollout.'));
      const releaseId = String(res.body.releaseId || '');
      // The server's answer, never a guess: false whenever sharing is off, and
      // for a test rollout, so nothing here reads a flag of its own.
      const firstRelease = res.body.firstRelease === true;
      const clientAction: ChappiClientAction = releaseId
        ? {
            type: 'navigate',
            href: `/dashboard?release=${releaseId}`,
            ...(firstRelease ? { offerFirstShareFor: releaseId } : {}),
          }
        : { type: 'refresh' };
      // Branch on what the API actually did, not on the flag: with the
      // planner on, the release is created with no tasks and the manager
      // plans it, so promising a generated plan here would be a lie.
      const plannerPending = res.body.plannerPending === true;
      const created = plannerPending
        ? `Created "${title}". Open it to plan the rollout with AI.`
        : `Created "${title}" and generated its rollout tasks.`;
      return {
        ok: true,
        // Factual, and deliberately NOT "the share sheet opens now": over MCP
        // the clientAction is dropped, so that sentence would be untrue there.
        // What the in-app model should do about it lives in ROLE.
        summary: firstRelease ? `${created} This is their first rollout.` : created,
        data: { releaseId, firstRelease },
        clientAction,
      };
    },
  },
  {
    name: 'create_task',
    kind: 'mutate',
    level: 'auto',
    description:
      'Create a task on a rollout (releaseId) or on a project still being made (recordId). Pass exactly one of the two.',
    inputSchema: {
      type: 'object',
      properties: {
        releaseId: { type: 'string', description: 'The rollout. Leave out when recordId is set.' },
        recordId: {
          type: 'string',
          description: 'A project (an idea or being made). Leave out when releaseId is set.',
        },
        title: { type: 'string' },
        description: { type: 'string' },
        dueDate: { type: 'string', description: 'YYYY-MM-DD' },
        priority: { type: 'string', description: 'none, low, medium, high' },
        assigneeId: { type: 'string', description: 'Team member user id to assign.' },
      },
      required: ['title'],
    },
    execute: async (ctx, args) => {
      const title = argString(args, 'title');
      if (!title) return fail('title is required.');
      // One rule for the route and this tool (lib/project-tasks.ts).
      const owner = decideTaskOwner({ releaseId: argString(args, 'releaseId'), recordId: argString(args, 'recordId') });
      if ('error' in owner) return fail(owner.error);
      const res = await callInternalApi(ctx, '/api/tasks', {
        method: 'POST',
        body: {
          ...(owner.value.recordId ? { recordId: owner.value.recordId } : { releaseId: owner.value.releaseId }),
          title,
          description: argString(args, 'description') || undefined,
          dueDate: argString(args, 'dueDate') || undefined,
          priority: argString(args, 'priority') || undefined,
          assignedToUserId: argString(args, 'assigneeId') || undefined,
          autoGenerated: false,
          source: 'quick_create',
        },
      });
      if (!res.ok) return fail(String(res.body.error || 'Could not create the task.'));
      return {
        ok: true,
        summary: `Added "${title}".`,
        data: { taskId: res.body.taskId ?? (res.body.task as { id?: string })?.id ?? null },
        clientAction: { type: 'refresh' },
      };
    },
  },
  {
    name: 'create_note',
    kind: 'mutate',
    level: 'auto',
    description: "Create a private note for the user. Optionally attach it to a rollout.",
    inputSchema: {
      type: 'object',
      properties: {
        body: {
          type: 'string',
          description: 'The note text. Its first line becomes the title.',
        },
        releaseId: {
          type: 'string',
          description: 'Rollout to attach the note to. Omit for a note with no rollout.',
        },
      },
      required: ['body'],
    },
    execute: async (ctx, args) => {
      const body = argString(args, 'body');
      if (!body) return fail('The note needs some text.');
      const res = await callInternalApi(ctx, '/api/notes', {
        method: 'POST',
        // Explicit null, not undefined: the route distinguishes "no release"
        // from a malformed value, and JSON.stringify would drop undefined.
        body: { body, releaseId: argString(args, 'releaseId') || null },
      });
      // The route 404s for two unrelated reasons and the model needs to tell
      // them apart: the feature being off ('Not found.', the flag gate) versus
      // a release that isn't the user's ('Release not found.', which is a
      // useful thing to relay). Matching the exact flag-gate string keeps the
      // ownership message intact instead of swallowing both as "not enabled".
      //
      // Translating the flag here rather than gating registration keeps the
      // check per-request: NEXT_PUBLIC_* reads are inlined at build time, so a
      // registry-level gate would bake the answer into the bundle. Same
      // approach generate_status_update takes below.
      if (isFlagGateOff(res)) {
        return fail("Notes aren't enabled yet.");
      }
      if (!res.ok) return fail(String(res.body.error || 'Could not save the note.'));
      return {
        ok: true,
        summary: 'Saved the note.',
        data: { noteId: (res.body.note as { id?: string })?.id ?? null },
        // Deliberately no clientAction. Navigating away mid-conversation would
        // interrupt the capture the user is still in, and `refresh` re-syncs
        // the command center, which does not carry notes.
      };
    },
  },
  {
    name: 'update_task',
    kind: 'mutate',
    level: 'auto',
    description:
      'Update a task: title, description, due date, priority, or assignee. This is also how you assign or reassign a task — pass assigneeId. Only include the fields you are changing.',
    inputSchema: {
      type: 'object',
      properties: {
        taskId: { type: 'string' },
        title: { type: 'string' },
        description: { type: 'string' },
        dueDate: { type: 'string', description: 'YYYY-MM-DD' },
        priority: { type: 'string', description: 'none, low, medium, high' },
        assigneeId: {
          type: 'string',
          description:
            'Team member user id. Resolve names to ids with list_workspace_members first — never guess.',
        },
      },
      required: ['taskId'],
    },
    execute: async (ctx, args) => {
      const taskId = argString(args, 'taskId');
      if (!taskId) return fail('taskId is required.');
      const patch: Record<string, unknown> = {};
      if (argString(args, 'title')) patch.title = argString(args, 'title');
      if (argString(args, 'description')) patch.description = argString(args, 'description');
      if (argString(args, 'dueDate')) patch.dueDate = argString(args, 'dueDate');
      if (argString(args, 'priority')) patch.priority = argString(args, 'priority');
      if (argString(args, 'assigneeId')) patch.assignedToUserId = argString(args, 'assigneeId');
      if (Object.keys(patch).length === 0) return fail('Nothing to update — provide a field to change.');
      const res = await callInternalApi(ctx, `/api/tasks/${taskId}`, { method: 'PATCH', body: patch });
      if (!res.ok) return fail(String(res.body.error || 'Could not update the task.'));
      return { ok: true, summary: 'Task updated.', clientAction: { type: 'refresh' } };
    },
  },
  {
    name: 'complete_task',
    kind: 'mutate',
    level: 'auto',
    description:
      'Mark a task done. Enforces the dependency gate — a task blocked by unfinished dependencies cannot be completed.',
    inputSchema: {
      type: 'object',
      properties: { taskId: { type: 'string' } },
      required: ['taskId'],
    },
    execute: async (ctx, args) => {
      const taskId = argString(args, 'taskId');
      if (!taskId) return fail('taskId is required.');
      const result = await new TaskService(ctx.adminClient).completeTaskWithCascade(
        taskId,
        ctx.user.id,
        ctx.workspaceIds
      );
      if (!result.ok) return fail(result.message);
      const unlocked = result.unlockedIds.length
        ? ` Unlocked ${result.unlockedIds.length} dependent task(s).`
        : '';
      return {
        ok: true,
        summary: `Marked the task done.${unlocked}`,
        clientAction: { type: 'refresh' },
      };
    },
  },
  {
    name: 'complete_tasks',
    kind: 'mutate',
    level: 'auto',
    description:
      'Mark several tasks done in one step (up to 50). Use this instead of calling complete_task again and again when the user asks to finish more than one ("mark all of this week\'s done"). Resolve the ids with list_tasks first; never guess. Each task gets the same dependency gate as complete_task; blocked or missing ones are skipped and reported.',
    inputSchema: {
      type: 'object',
      properties: {
        taskIds: { type: 'array', items: { type: 'string' }, description: 'Ids of the tasks to mark done.' },
      },
      required: ['taskIds'],
    },
    execute: async (ctx, args) => {
      const taskIds = Array.from(new Set(argStringArray(args, 'taskIds')));
      if (taskIds.length === 0) return fail('taskIds is required.');
      if (taskIds.length > 50) return fail('Too many at once. Mark up to 50 tasks per step.');
      const service = new TaskService(ctx.adminClient);
      const done: string[] = [];
      const skipped: { taskId: string; reason: string }[] = [];
      let unlocked = 0;
      // Sequential on purpose: completing one task can unlock the next in the
      // same chain, and each call re-reads the release's dependency graph.
      for (const taskId of taskIds) {
        try {
          const result = await service.completeTaskWithCascade(taskId, ctx.user.id, ctx.workspaceIds);
          if (result.ok) {
            done.push(taskId);
            unlocked += result.unlockedIds.length;
          } else {
            skipped.push({ taskId, reason: result.message });
          }
        } catch {
          skipped.push({ taskId, reason: 'Could not save this one.' });
        }
      }
      if (done.length === 0) {
        return fail(`None marked done. ${skipped.map((s) => s.reason).join(' ')}`.trim());
      }
      const parts = [`Marked ${done.length} task(s) done.`];
      if (skipped.length) parts.push(`Skipped ${skipped.length}.`);
      if (unlocked) parts.push(`Unlocked ${unlocked} dependent task(s).`);
      return {
        ok: true,
        summary: parts.join(' '),
        data: { done, skipped },
        clientAction: { type: 'refresh' },
      };
    },
  },
  {
    name: 'reopen_task',
    kind: 'mutate',
    level: 'auto',
    description: 'Reopen a completed task (set it back to todo).',
    inputSchema: {
      type: 'object',
      properties: { taskId: { type: 'string' } },
      required: ['taskId'],
    },
    execute: async (ctx, args) => {
      const taskId = argString(args, 'taskId');
      if (!taskId) return fail('taskId is required.');
      const result = await new TaskService(ctx.adminClient).reopenTask(taskId, ctx.workspaceIds);
      if (!result.ok) return fail(result.message);
      return { ok: true, summary: 'Task reopened.', clientAction: { type: 'refresh' } };
    },
  },
  {
    name: 'generate_status_update',
    kind: 'mutate',
    level: 'auto',
    description: 'Generate a one-paragraph status update for a rollout.',
    inputSchema: {
      type: 'object',
      properties: { releaseId: { type: 'string' } },
      required: ['releaseId'],
    },
    execute: async (ctx, args) => {
      const releaseId = argString(args, 'releaseId');
      if (!releaseId) return fail('releaseId is required.');
      const res = await callInternalApi(ctx, `/api/releases/${releaseId}/generate-status`, {
        method: 'POST',
        body: {},
      });
      if (!res.ok) {
        // isFlagGateOff, not a bare 404: this route answers 404 for a release
        // that is not yours as well as for the flag being off, and telling
        // someone the generator "is not enabled" when they simply named the
        // wrong release sends them looking for a switch that is already on.
        if (isFlagGateOff(res)) return fail('The status update generator is not enabled yet.');
        return fail(String(res.body.error || 'Could not generate the status update.'));
      }
      const statusUpdate = String(res.body.status_update || '');
      // The figures travel with the paragraph. `stats` used to be read only by
      // the modal behind the "Status update" pill (the route's own comment
      // said so), and that pill was removed 2026-09-07 — so without this the
      // verification the tiles existed for would have gone with the button.
      // In agentic mode the model reads this summary, so it also gives it real
      // numbers to quote instead of inferring them from the prose.
      const facts = res.body.stats
        ? describeStatusFacts(res.body.stats as StatusFacts)
        : '';
      return {
        ok: true,
        summary: [statusUpdate || 'Generated a status update.', facts]
          .filter(Boolean)
          .join('\n\n'),
        data: { statusUpdate },
      };
    },
  },
  {
    name: 'navigate',
    kind: 'mutate',
    level: 'suggest',
    description: 'Take the user to a page: the dashboard, settings, or a specific rollout.',
    inputSchema: {
      type: 'object',
      properties: {
        target: { type: 'string', enum: ['dashboard', 'settings', 'release'] },
        releaseId: { type: 'string', description: 'Required when target is "rollout".' },
      },
      required: ['target'],
    },
    execute: async (_ctx, args) => {
      const target = argString(args, 'target');
      const releaseId = argString(args, 'releaseId');
      let href = '/dashboard';
      if (target === 'settings') href = settingsDeepLink();
      else if (target === 'release') {
        if (!releaseId) return fail('releaseId is required to open a release.');
        href = `/dashboard?release=${releaseId}`;
      }
      return { ok: true, summary: 'Navigating…', clientAction: { type: 'navigate', href } };
    },
  },
];
