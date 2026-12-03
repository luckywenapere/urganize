import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedAdmin } from '@/app/api/_shared/auth';
import { isTeamChatEnabled, loadTeamChatSummaries } from '@/lib/team-chat-server';

const ids = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((id): id is string => typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id)).map((id) => id.toLowerCase())
    : [];

// New counts for the team chat buttons and lists (#1483, #1504).
// POST { releaseIds, recordIds } and get back
//   unread: { <releaseId>: count }       the rollouts list's dots, as before
//   rooms:  { 'rollout:<id>' | 'project:<id>': { unread, last } }
// for the ones this person can open.
export async function POST(request: NextRequest) {
  if (!isTeamChatEnabled()) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const auth = await requireAuthenticatedAdmin(request);
  if ('error' in auth) return auth.error ?? NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { releaseIds?: unknown; recordIds?: unknown };
  const releaseIds = ids(body.releaseIds);
  try {
    const rooms = await loadTeamChatSummaries(auth.adminClient, auth.user, { releaseIds, recordIds: ids(body.recordIds) });
    const unread: Record<string, number> = {};
    for (const id of releaseIds) {
      const count = rooms[`rollout:${id}`]?.unread ?? 0;
      if (count > 0) unread[id] = count;
    }
    return NextResponse.json({ unread, rooms });
  } catch (error) {
    console.error('[team-chat] unread failed', error instanceof Error ? error.message : error);
    return NextResponse.json({ unread: {}, rooms: {} });
  }
}
