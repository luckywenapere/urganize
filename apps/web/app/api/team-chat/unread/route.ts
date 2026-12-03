import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedAdmin } from '@/app/api/_shared/auth';
import { isTeamChatEnabled, loadRolloutUnread } from '@/lib/team-chat-server';

// Unread counts for the rollouts list's dots (#1483). POST { releaseIds } and
// get back { unread: { <releaseId>: count } } for the ones this person can see.
export async function POST(request: NextRequest) {
  if (!isTeamChatEnabled()) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const auth = await requireAuthenticatedAdmin(request);
  if ('error' in auth) return auth.error ?? NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { releaseIds?: unknown };
  const ids = Array.isArray(body.releaseIds)
    ? body.releaseIds.filter((id): id is string => typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id)).map((id) => id.toLowerCase())
    : [];
  try {
    return NextResponse.json({ unread: await loadRolloutUnread(auth.adminClient, auth.user, ids) });
  } catch (error) {
    console.error('[team-chat] unread failed', error instanceof Error ? error.message : error);
    return NextResponse.json({ unread: {} });
  }
}
