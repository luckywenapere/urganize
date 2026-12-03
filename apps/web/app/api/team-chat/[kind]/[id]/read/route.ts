import { NextRequest, NextResponse } from 'next/server';
import { markTeamChatRead } from '@/lib/team-chat-server';
import { openTeamChatRoom } from '@/app/api/team-chat/_shared';

// Marks the room read for this person: clears the unread dot and the morning
// brief line (#1483).
export async function POST(request: NextRequest, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const opened = await openTeamChatRoom(request, await params);
  if ('error' in opened) return opened.error;
  const { adminClient, user, info } = opened.context;
  try {
    await markTeamChatRead(adminClient, user.id, info.room);
  } catch (error) {
    console.error('[team-chat] mark read failed', error instanceof Error ? error.message : error);
  }
  return NextResponse.json({ ok: true });
}
