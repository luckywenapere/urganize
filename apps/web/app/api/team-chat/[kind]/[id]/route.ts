import { NextRequest, NextResponse, after } from 'next/server';
import { toChatPeoplePayload } from '@/lib/release-chat-server';
import { TEAM_CHAT_MAX_LENGTH } from '@/lib/team-chat';
import {
  insertPersonMessage,
  loadTeamChatPage,
  loadTeamChatPeople,
  notifyTeamChatMessage,
  pingTeamChat,
  TEAM_CHAT_READS_TABLE,
} from '@/lib/team-chat-server';
import { teamChatRoomKey } from '@/lib/team-chat';
import { openTeamChatRoom } from '@/app/api/team-chat/_shared';

// One room of the team chat (#1483). GET reads a page of messages (newest page,
// or the one before ?before=<created_at>), the names the @ picker offers, and
// when this person last read the room. POST sends a person's message. Asking
// UrgAns is a second call, to /api/urgans with the room, made by the screen
// once this one has saved the question.

type Params = { params: Promise<{ kind: string; id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const opened = await openTeamChatRoom(request, await params);
  if ('error' in opened) return opened.error;
  const { adminClient, user, info } = opened.context;
  const before = request.nextUrl.searchParams.get('before');
  // Passed through as sent (when it parses): a JS Date would cut the
  // database's microseconds and skip messages at the page edge.
  const beforeAt = before && before.length <= 40 && !Number.isNaN(Date.parse(before)) ? before : null;

  try {
    const [page, people, read] = await Promise.all([
      loadTeamChatPage(adminClient, info.room, user.id, { before: beforeAt }),
      beforeAt ? Promise.resolve(null) : loadTeamChatPeople(adminClient, info),
      beforeAt
        ? Promise.resolve(null)
        : adminClient
            .from(TEAM_CHAT_READS_TABLE)
            .select('last_read_at')
            .eq('user_id', user.id)
            .eq('room_key', teamChatRoomKey(info.room))
            .maybeSingle(),
    ]);
    return NextResponse.json({
      room: info.room,
      title: info.title,
      messages: page.messages,
      hasMore: page.hasMore,
      ...(people ? { people: toChatPeoplePayload(people) } : {}),
      lastReadAt: (read?.data as { last_read_at?: string } | null)?.last_read_at ?? null,
      canModerate: info.isTeamOwner,
    });
  } catch (error) {
    console.error('[team-chat] read failed', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Could not load the chat.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: Params) {
  const opened = await openTeamChatRoom(request, await params);
  if ('error' in opened) return opened.error;
  const { adminClient, user, info } = opened.context;

  const body = (await request.json().catch(() => ({}))) as { content?: unknown };
  const content = typeof body.content === 'string' ? body.content.trim() : '';
  if (!content) return NextResponse.json({ error: 'Write a message first.' }, { status: 400 });
  if (content.length > TEAM_CHAT_MAX_LENGTH) {
    return NextResponse.json({ error: 'That message is too long.' }, { status: 400 });
  }

  let id: string;
  try {
    id = await insertPersonMessage(adminClient, info.room, user.id, content);
  } catch (error) {
    console.error('[team-chat] send failed', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Could not send the message.' }, { status: 500 });
  }

  after(async () => {
    await pingTeamChat(info.room);
    await notifyTeamChatMessage(adminClient, { info, messageId: id, authorId: user.id, content });
  });

  return NextResponse.json({ id }, { status: 201 });
}
