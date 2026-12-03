import { NextRequest, NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  buildReadOnlyResponse,
  isReadOnlyWorkspaceMember,
  loadWorkspaceAccessContext,
  requireAuthenticatedAdmin,
} from '@/lib/tasks-server';
import { ensureReleaseVisible } from '@/app/api/pitching/_shared';
import { resolveReleaseWorkspace } from '@/lib/claim-owner-server';
import { resolveRecordsContext } from '@/app/api/records/_shared';
import { isUuid } from '@/lib/next-records';
import { loadSongRow, type SongRow } from '@/lib/songs/server';

// The one gate for the song routes (#1501). A rollout's songs are seen by
// whoever can see the rollout (the same check Pitch uses); a project's songs by
// whoever can see the project (the records gate). Guests can listen, not change.

export type ReleaseSongsContext = {
  admin: SupabaseClient;
  userId: string;
  workspaceId: string;
  releaseId: string;
  releaseTitle: string;
  releaseDate: string | null;
};

const notFound = () => NextResponse.json({ error: 'Not found.' }, { status: 404 });

export async function releaseSongsGate(
  request: NextRequest,
  releaseId: string,
  write: boolean
): Promise<{ error: NextResponse } | { context: ReleaseSongsContext }> {
  if (!isUuid(releaseId)) return { error: notFound() };
  const auth = await requireAuthenticatedAdmin(request);
  if ('error' in auth) return { error: auth.error ?? NextResponse.json({ error: 'Unauthorized.' }, { status: 401 }) };
  const visible = await ensureReleaseVisible(auth.adminClient, releaseId, auth.user);
  if ('error' in visible) return { error: visible.error };
  const team = await resolveReleaseWorkspace(auth.adminClient, releaseId);
  if (!team) return { error: notFound() };
  if (write) {
    const access = await loadWorkspaceAccessContext(auth.adminClient, auth.user);
    if (isReadOnlyWorkspaceMember(access, team.workspaceId)) return { error: buildReadOnlyResponse() };
  }
  const { data } = await auth.adminClient.from('releases').select('release_date').eq('id', releaseId).maybeSingle();
  const releaseDate = (data as { release_date?: string | null } | null)?.release_date ?? null;
  return {
    context: {
      admin: auth.adminClient,
      userId: auth.user.id,
      workspaceId: team.workspaceId,
      releaseId,
      releaseTitle: visible.title,
      releaseDate,
    },
  };
}

export type SongContext = { admin: SupabaseClient; userId: string; song: SongRow };

/** A single song, reached through its project or its rollout. */
export async function songGate(
  request: NextRequest,
  songId: string,
  write: boolean
): Promise<{ error: NextResponse } | { context: SongContext }> {
  if (!isUuid(songId)) return { error: notFound() };
  const auth = await requireAuthenticatedAdmin(request);
  if ('error' in auth) return { error: auth.error ?? NextResponse.json({ error: 'Unauthorized.' }, { status: 401 }) };
  const song = await loadSongRow(auth.adminClient, songId);
  if (!song) return { error: notFound() };

  if (song.releaseId) {
    const gate = await releaseSongsGate(request, song.releaseId, write);
    if (!('error' in gate) && gate.context.workspaceId === song.workspaceId) {
      return { context: { admin: gate.context.admin, userId: gate.context.userId, song } };
    }
    if (!song.recordId) return { error: 'error' in gate ? gate.error : notFound() };
  }
  if (song.recordId) {
    const gate = await resolveRecordsContext(request, { recordId: song.recordId }, { write });
    if ('error' in gate) return { error: gate.error };
    if (gate.context.workspaceId !== song.workspaceId) return { error: notFound() };
    return { context: { admin: gate.context.adminClient, userId: gate.context.userId, song } };
  }
  return { error: notFound() };
}

export async function readJson(request: NextRequest): Promise<Record<string, unknown>> {
  const body = (await request.json().catch(() => null)) as unknown;
  return body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
}
