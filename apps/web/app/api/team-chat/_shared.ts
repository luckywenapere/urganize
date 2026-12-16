import type { Db } from '@/lib/supabase/database';
import { NextRequest, NextResponse } from 'next/server';
import type { User } from '@supabase/supabase-js';
import { requireAuthenticatedAdmin } from '@/app/api/_shared/auth';
import { parseTeamChatRoom } from '@/lib/team-chat';
import { isTeamChatEnabled, resolveTeamChatRoom, type TeamChatRoomInfo } from '@/lib/team-chat-server';

// The one gate for /api/team-chat (#1483): switch on, signed in with access,
// a well-formed room, and a room this person can open. Anything else is a 404
// so a room's existence never leaks.

export type TeamChatRouteContext = { adminClient: Db; user: User; info: TeamChatRoomInfo };

export const notFound = () => NextResponse.json({ error: 'Not found.' }, { status: 404 });

export async function openTeamChatRoom(
  request: NextRequest,
  params: { kind: string; id: string }
): Promise<{ error: NextResponse } | { context: TeamChatRouteContext }> {
  if (!isTeamChatEnabled()) return { error: notFound() };
  const room = parseTeamChatRoom(params.kind, params.id);
  if (!room) return { error: notFound() };
  const auth = await requireAuthenticatedAdmin(request);
  if ('error' in auth) return { error: auth.error ?? NextResponse.json({ error: 'Unauthorized.' }, { status: 401 }) };
  const resolved = await resolveTeamChatRoom(auth.adminClient, auth.user, room);
  if ('error' in resolved) return resolved;
  return { context: { adminClient: auth.adminClient, user: auth.user, info: resolved.info } };
}
