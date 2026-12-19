import { NextRequest, NextResponse } from 'next/server';
import { loadWorkspaceAccessContext, requireAuthenticatedAdmin } from '@/lib/tasks-server';
import { findNextShow } from '@/lib/shows/next-show-server';

// The soonest show for the card on Home (#1623). A member limited to chosen
// rollouts gets none, the same rule as projects (records are artist-wide).
export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedAdmin(request);
  if ('error' in auth) return auth.error ?? NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const access = await loadWorkspaceAccessContext(auth.adminClient, auth.user);
  const workspaceId = access.primaryWorkspaceId;
  if (!workspaceId || access.releaseScopeByWorkspaceId[workspaceId]) return NextResponse.json({ show: null });
  const show = await findNextShow(auth.adminClient, {
    workspaceId,
    artistScope: access.artistScopeByWorkspaceId[workspaceId] ?? null,
  });
  return NextResponse.json({ show }, { headers: { 'Cache-Control': 'no-store' } });
}
