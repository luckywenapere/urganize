import { NextRequest, NextResponse } from 'next/server';
import {
  TASK_ACTIVITY_TABLE,
  TASK_OUTCOMES_TABLE,
  loadProfilesByIds,
  loadWorkspaceAccessContext,
  requireAuthenticatedAdmin,
} from '@/lib/tasks-server';
import { TaskService } from '@/lib/services/task-service';
import { ReleaseService } from '@/lib/services/release-service';
import type { TeamFeedEvent } from '@/lib/home/team-feed';

// What your team did (#1621 step 4, #1613 mock): the raw events of the last
// two days on activities the viewer can already see. The phone Home builds
// the lines (lib/home/team-feed.ts) with the rollouts it already holds.
//
// Visibility: only tasks returned by getTasksForUser (the same access rules as
// every task list) are read, so nothing here widens what anyone sees. Two
// existing tables: an update that set the status to done (task_activity,
// metadata.status since #1621), comments (task_comments), how an activity
// went (task_outcomes) and playlist adds on the viewer's drops
// (playlist_pitches with status added; the drops come from the same release
// read as Home, so a pitch on a drop you cannot open never leaves).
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
      const [updates, comments, outcomes] = await Promise.all([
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
        adminClient
          .from(TASK_OUTCOMES_TABLE)
          .select('task_id,created_by,outcome,updated_at')
          .in('task_id', chunk)
          .gte('updated_at', since)
          .limit(ROW_LIMIT),
      ]);
      for (const row of (outcomes.data ?? []) as { task_id: string; created_by: string; outcome: string; updated_at: string }[]) {
        if (row.outcome === 'went_well' || row.outcome === 'went_okay' || row.outcome === 'not_to_plan') {
          events.push({ kind: 'reviewed', actorId: row.created_by, taskId: row.task_id, rating: row.outcome, at: row.updated_at });
        }
      }
      if (outcomes.error) console.warn('[home/team-feed] reviews read failed:', outcomes.error.message);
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

    // Playlist adds on drops the viewer can open, from the same release read as Home.
    const releases = (await new ReleaseService(adminClient).getReleasesForUser(
      user.id,
      access.releaseOwnerIds,
      access.artistScopeByOwnerId,
      access.releaseScopeByOwnerId
    )) as { id: string }[];
    const releaseIds = releases.map((release) => release.id);
    for (let i = 0; i < releaseIds.length; i += CHUNK) {
      const pitches = await adminClient
        .from('playlist_pitches')
        .select('release_id,created_by,playlist_name,responded_at,updated_at')
        .in('release_id', releaseIds.slice(i, i + CHUNK))
        .eq('status', 'added')
        .gte('updated_at', since)
        .limit(ROW_LIMIT);
      if (pitches.error) console.warn('[home/team-feed] pitches read failed:', pitches.error.message);
      for (const row of (pitches.data ?? []) as {
        release_id: string | null;
        created_by: string | null;
        playlist_name: string;
        responded_at: string | null;
        updated_at: string;
      }[]) {
        if (!row.release_id || !row.created_by) continue;
        events.push({
          kind: 'playlisted',
          actorId: row.created_by,
          releaseId: row.release_id,
          playlistName: row.playlist_name,
          at: row.responded_at ?? row.updated_at,
        });
      }
    }

    // Only the tasks the events name travel back.
    const named = new Set(events.flatMap((event) => ('taskId' in event ? [event.taskId] : [])));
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
