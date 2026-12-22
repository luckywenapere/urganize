import { NextRequest, NextResponse } from 'next/server';
import {
  TASK_ACTIVITY_TABLE,
  loadProfilesByIds,
  loadWorkspaceAccessContext,
  requireAuthenticatedAdmin,
} from '@/lib/tasks-server';
import { TaskService } from '@/lib/services/task-service';
import type { TeamFeedEvent } from '@/lib/home/team-feed';

// What your team did (#1621 step 4, #1613 mock): the raw events of the last
// two days on activities the viewer can already see. The phone Home builds
// the lines (lib/home/team-feed.ts) with the rollouts it already holds.
//
// Visibility: only tasks returned by getTasksForUser (the same access rules as
// every task list) are read, so nothing here widens what anyone sees. Two
// sources, both existing tables: an update that set the status to done
// (task_activity, metadata.status since #1621) and comments (task_comments).
// No new table, no migration. Never breaks Home: a failure answers empty.

export const dynamic = 'force-dynamic';

/** Start of yesterday in Lagos (UTC+1), as an ISO time. */
function sinceYesterdayLagos(now = new Date()): string {
  const lagos = new Date(now.getTime() + 3_600_000);
  const start = Date.UTC(lagos.getUTCFullYear(), lagos.getUTCMonth(), lagos.getUTCDate() - 1) - 3_600_000;
  return new Date(start).toISOString();
}

const CHUNK = 150;
const ROW_LIMIT = 500;

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedAdmin(request);
  if ('error' in auth) return auth.error;
  const { adminClient, user } = auth;
  try {
    const access = await loadWorkspaceAccessContext(adminClient, user);
    if (!access.workspaceIds.length || !access.membershipIds.length) {
      return NextResponse.json({ events: [], tasks: {}, people: {} });
    }
    const visible = (await new TaskService(adminClient).getTasksForUser(user.id, access, {})) as {
      id: string;
      title: string;
      releaseId?: string | null;
    }[];
    const tasks: Record<string, { title: string; releaseId: string | null }> = {};
    for (const task of visible) tasks[task.id] = { title: task.title, releaseId: task.releaseId ?? null };
    const ids = Object.keys(tasks);
    const since = sinceYesterdayLagos();

    const events: TeamFeedEvent[] = [];
    for (let i = 0; i < ids.length; i += CHUNK) {
      const chunk = ids.slice(i, i + CHUNK);
      const [updates, comments] = await Promise.all([
        adminClient
          .from(TASK_ACTIVITY_TABLE)
          .select('task_id,actor_id,metadata,created_at')
          .in('task_id', chunk)
          .gte('created_at', since)
          .order('created_at', { ascending: false })
          .limit(ROW_LIMIT),
        adminClient
          .from('task_comments')
          .select('task_id,user_id,created_at')
          .in('task_id', chunk)
          .gte('created_at', since)
          .order('created_at', { ascending: false })
          .limit(ROW_LIMIT),
      ]);
      for (const row of (updates.data ?? []) as { task_id: string; actor_id: string | null; metadata: unknown; created_at: string }[]) {
        const metadata = (row.metadata ?? {}) as { status?: unknown };
        if (row.actor_id && metadata.status === 'done') {
          events.push({ kind: 'finished', actorId: row.actor_id, taskId: row.task_id, at: row.created_at });
        }
      }
      for (const row of (comments.data ?? []) as { task_id: string; user_id: string; created_at: string }[]) {
        events.push({ kind: 'commented', actorId: row.user_id, taskId: row.task_id, at: row.created_at });
      }
      if (updates.error) console.warn('[home/team-feed] updates read failed:', updates.error.message);
      if (comments.error) console.warn('[home/team-feed] comments read failed:', comments.error.message);
    }

    // Only the tasks the events name travel back.
    const named = new Set(events.map((event) => event.taskId));
    const sent: typeof tasks = {};
    for (const id of named) sent[id] = tasks[id];
    const profiles = await loadProfilesByIds(adminClient, events.map((event) => event.actorId));
    const people: Record<string, string> = {};
    for (const [id, profile] of profiles) people[id] = String(profile.name || '').trim();

    return NextResponse.json({ events, tasks: sent, people });
  } catch (error) {
    console.error('[home/team-feed] request failed:', error);
    return NextResponse.json({ events: [], tasks: {}, people: {} });
  }
}
