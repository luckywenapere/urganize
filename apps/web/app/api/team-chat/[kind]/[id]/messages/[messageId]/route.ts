import { NextRequest, NextResponse, after } from 'next/server';
import {
  TEAM_CHAT_MAX_LENGTH,
  canDecideChange,
  canDeleteTeamChatMessage,
  canEditTeamChatMessage,
} from '@/lib/team-chat';
import { TEAM_CHAT_TABLE, loadTeamChatRow, moveChangeStatus, pingTeamChat } from '@/lib/team-chat-server';
import { notFound, openTeamChatRoom } from '@/app/api/team-chat/_shared';

// One message in a room (#1483).
// PATCH { content }        edits your own words (never notifies anyone again).
// PATCH { decision: 'no' } turns down a change UrgAns offered you. Saying yes
//                          runs the change, so it goes through /api/urgans.
// DELETE                   removes your own message, or any message if you own the team.

type Params = { params: Promise<{ kind: string; id: string; messageId: string }> };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(request: NextRequest, { params }: Params) {
  const resolved = await params;
  if (!UUID_RE.test(resolved.messageId)) return notFound();
  const opened = await openTeamChatRoom(request, resolved);
  if ('error' in opened) return opened.error;
  const { adminClient, user, info } = opened.context;

  const row = await loadTeamChatRow(adminClient, info.room, resolved.messageId);
  if (!row) return notFound();
  const body = (await request.json().catch(() => ({}))) as { content?: unknown; decision?: unknown };

  if (body.decision === 'no') {
    if (!canDecideChange(row, user.id)) {
      return NextResponse.json({ error: 'Only the person who asked can answer this.' }, { status: 403 });
    }
    const moved = await moveChangeStatus(adminClient, info.room, {
      messageId: row.id,
      userId: user.id,
      from: 'pending',
      to: 'declined',
    }).catch(() => false);
    if (!moved) return NextResponse.json({ error: 'This was already answered.' }, { status: 409 });
    after(() => pingTeamChat(info.room));
    return NextResponse.json({ ok: true });
  }

  const content = typeof body.content === 'string' ? body.content.trim() : '';
  if (!content) return NextResponse.json({ error: 'Write a message first.' }, { status: 400 });
  if (content.length > TEAM_CHAT_MAX_LENGTH) return NextResponse.json({ error: 'That message is too long.' }, { status: 400 });
  if (!canEditTeamChatMessage(row, user.id)) {
    return NextResponse.json({ error: 'You can only edit your own messages.' }, { status: 403 });
  }
  const { error } = await adminClient
    .from(TEAM_CHAT_TABLE)
    .update({ content, edited_at: new Date().toISOString() })
    .eq('id', row.id)
    .eq('user_id', user.id)
    .is('deleted_at', null);
  if (error) return NextResponse.json({ error: 'Could not save the edit.' }, { status: 500 });
  after(() => pingTeamChat(info.room));
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const resolved = await params;
  if (!UUID_RE.test(resolved.messageId)) return notFound();
  const opened = await openTeamChatRoom(request, resolved);
  if ('error' in opened) return opened.error;
  const { adminClient, user, info } = opened.context;

  const row = await loadTeamChatRow(adminClient, info.room, resolved.messageId);
  if (!row) return notFound();
  if (!canDeleteTeamChatMessage(row, { userId: user.id, isTeamOwner: info.isTeamOwner })) {
    return NextResponse.json({ error: 'You can only delete your own messages.' }, { status: 403 });
  }
  // A change still waiting for a yes cannot be said yes to once it is gone.
  const update: Record<string, unknown> = { deleted_at: new Date().toISOString() };
  if (row.kind === 'change' && row.change_status === 'pending') update.change_status = 'declined';
  const { error } = await adminClient.from(TEAM_CHAT_TABLE).update(update).eq('id', row.id).is('deleted_at', null);
  if (error) return NextResponse.json({ error: 'Could not delete the message.' }, { status: 500 });
  after(() => pingTeamChat(info.room));
  return NextResponse.json({ ok: true });
}
