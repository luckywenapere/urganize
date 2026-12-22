import { NextRequest, NextResponse } from 'next/server';
import { loadWorkspaceAccessContext, requireAuthenticatedAdmin } from '@/lib/tasks-server';
import { listRecordsInMaking } from '@/lib/next-records-server';

// Every open project (Idea or Making) the caller can see, newest first, for
// the phone Team tab's Team chats (#1621). Same scope as the assistant's
// project tools: an artist-scoped teammate sees that artist's projects, a
// drop-scoped one sees none. A failed read answers an empty list.

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedAdmin(request);
  if ('error' in auth) return auth.error;
  try {
    const access = await loadWorkspaceAccessContext(auth.adminClient, auth.user);
    const records = await listRecordsInMaking(auth.adminClient, {
      workspaceIds: access.workspaceIds,
      artistScopeByWorkspaceId: access.artistScopeByWorkspaceId,
      releaseScopeByWorkspaceId: access.releaseScopeByWorkspaceId,
    });
    return NextResponse.json({
      projects: (records ?? []).map((record) => ({ id: record.id, title: record.title, artistId: record.artistId })),
    });
  } catch (error) {
    console.error('[home/open-projects] request failed:', error);
    return NextResponse.json({ projects: [] });
  }
}
