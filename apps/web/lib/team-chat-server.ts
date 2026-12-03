// The team chat's reads, writes, access check, live ping and notifications
// (2026-12-03, #1483). The rules are pure, in lib/team-chat.ts.
//
// Access: a rollout's chat is open to everyone who can see the rollout
// (decideReleaseAccess, guests included: talking is not changing the plan). A
// project's chat is open to everyone who can see the project (the same rule as
// app/api/records/_shared.ts). Changing the plan is a separate check made by
// the tool UrgAns runs, against the person who asked.

import { NextResponse } from 'next/server';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { ensureReleaseTeamReadAccess } from '@/lib/release-access-server';
import { decideReleaseAccess } from '@/lib/release-access';
import { loadProfilesByIds, loadWorkspaceAccessContext } from '@/lib/tasks-server';
import { getInitials } from '@/lib/tasks';
import { chatNameFor, loadReleaseChatPeople, type ReleaseChatPerson } from '@/lib/release-chat-server';
import { buildChatMentionPush, chatEmailExcerpt, chatEmailRecipients } from '@/lib/chat-mentions';
import { sendEmail, isEmailConfigured } from '@/lib/email';
import { APP_URL } from '@/lib/email/links';
import { sendPushToUsers } from '@/lib/push-server';
import { RECORDS_TABLE } from '@/lib/next-records-server';
import {
  TEAM_CHAT_HISTORY_LIMIT,
  TEAM_CHAT_PAGE_SIZE,
  buildTeamChatHistory,
  countTeamChatUnread,
  isTeamChatOn,
  teamChatPath,
  teamChatPreview,
  teamChatRoomKey,
  teamChatTopic,
  type TeamChatChange,
  type TeamChatChangeStatus,
  type TeamChatMessage,
  type TeamChatRoom,
  type TeamChatRoomSummary,
  type TeamChatRowLike,
} from '@/lib/team-chat';
import type { ChappiMessage, ChappiPendingConfirmation } from '@/lib/chappi/types';

export const TEAM_CHAT_TABLE = 'team_chat_messages';
export const TEAM_CHAT_READS_TABLE = 'team_chat_reads';

/** On unless switched off with NEXT_PUBLIC_FEATURE_TEAM_CHAT=false. */
export const isTeamChatEnabled = isTeamChatOn;

const COLUMNS =
  'id,release_id,record_id,author_kind,user_id,answering_user_id,kind,content,change,change_status,asked_by,created_at,edited_at,deleted_at';

export type TeamChatRow = TeamChatRowLike & {
  release_id: string | null;
  record_id: string | null;
  answering_user_id: string | null;
  edited_at: string | null;
  deleted_at: string | null;
};

/** What the routes know about a room once access is checked. */
export type TeamChatRoomInfo = {
  room: TeamChatRoom;
  title: string;
  /** The rollout's owner, or the project team's owner. */
  ownerUserId: string;
  artistId: string;
  isTeamOwner: boolean;
};

const notFound = () => NextResponse.json({ error: 'Not found.' }, { status: 404 });

const roomColumn = (room: TeamChatRoom) => (room.kind === 'rollout' ? 'release_id' : 'record_id');

/** Can this person open this room? Every route asks first. */
export async function resolveTeamChatRoom(
  admin: SupabaseClient,
  user: User,
  room: TeamChatRoom
): Promise<{ error: NextResponse } | { info: TeamChatRoomInfo }> {
  if (room.kind === 'rollout') {
    const access = await ensureReleaseTeamReadAccess(admin, room.id, user);
    if ('error' in access) return access;
    return {
      info: {
        room,
        title: access.release.title,
        ownerUserId: access.release.ownerUserId,
        artistId: access.release.artistId,
        isTeamOwner: access.release.ownerUserId === user.id,
      },
    };
  }

  const { data: record } = await admin
    .from(RECORDS_TABLE)
    .select('id,title,artist_id,workspace_id')
    .eq('id', room.id)
    .maybeSingle();
  const row = record as { title?: string; artist_id?: string; workspace_id?: string } | null;
  if (!row?.workspace_id || !row.artist_id) return { error: notFound() };

  const access = await loadWorkspaceAccessContext(admin, user);
  const workspaceId = access.primaryWorkspaceId;
  if (!workspaceId || workspaceId !== row.workspace_id) return { error: notFound() };
  const scope = access.artistScopeByWorkspaceId[workspaceId];
  if (scope && scope !== row.artist_id) return { error: notFound() };
  if (access.releaseScopeByWorkspaceId[workspaceId]) return { error: notFound() };

  const ownerUserId = String(access.primaryWorkspace?.ownerId || '');
  return {
    info: {
      room,
      title: String(row.title || 'Project'),
      ownerUserId,
      artistId: row.artist_id,
      isTeamOwner: Boolean(ownerUserId) && ownerUserId === user.id,
    },
  };
}

/** Everyone who can open the room: the @ picker and who a tag can reach. */
export async function loadTeamChatPeople(admin: SupabaseClient, info: TeamChatRoomInfo): Promise<ReleaseChatPerson[]> {
  if (info.room.kind === 'rollout') {
    return loadReleaseChatPeople(admin, { ownerUserId: info.ownerUserId, artistId: info.artistId, id: info.room.id });
  }
  const ids = new Set<string>();
  if (info.ownerUserId) ids.add(info.ownerUserId);
  try {
    const { data: record } = await admin.from(RECORDS_TABLE).select('workspace_id').eq('id', info.room.id).maybeSingle();
    const workspaceId = (record as { workspace_id?: string } | null)?.workspace_id;
    if (workspaceId) {
      const { data } = await admin
        .from('workspace_members')
        .select('user_id,artist_scope_id,release_scope_ids')
        .eq('workspace_id', workspaceId)
        .eq('status', 'active');
      for (const member of (data || []) as Array<{ user_id: string | null; artist_scope_id: string | null; release_scope_ids: string[] | null }>) {
        if (!member.user_id) continue;
        if (member.artist_scope_id && member.artist_scope_id !== info.artistId) continue;
        if (Array.isArray(member.release_scope_ids)) continue;
        ids.add(member.user_id);
      }
    }
  } catch (error) {
    console.error('[team-chat] could not read the team', error instanceof Error ? error.message : error);
  }
  const profiles = await loadProfilesByIds(admin, Array.from(ids));
  const people: ReleaseChatPerson[] = [];
  for (const id of ids) {
    const profile = profiles.get(id);
    const name = chatNameFor(profile);
    if (!name) continue;
    people.push({ userId: id, name, email: String(profile?.email || '').trim().toLowerCase() || null });
  }
  return people.sort((a, b) => a.name.localeCompare(b.name));
}

async function nameMap(admin: SupabaseClient, ids: Array<string | null | undefined>): Promise<Map<string, string>> {
  const unique = Array.from(new Set(ids.filter((id): id is string => Boolean(id))));
  const profiles = await loadProfilesByIds(admin, unique);
  const names = new Map<string, string>();
  for (const id of unique) names.set(id, chatNameFor(profiles.get(id)) || 'Team member');
  return names;
}

function readChange(raw: unknown): TeamChatChange | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  const text = (key: string) => (typeof value[key] === 'string' && (value[key] as string).trim() ? (value[key] as string).trim() : null);
  return {
    title: text('title') ?? 'A change to the plan',
    detail: text('detail'),
    confirmLabel: text('confirmLabel') ?? 'Yes, do it',
    cancelLabel: text('cancelLabel'),
  };
}

/** Rows as the chat screen gets them. A deleted message keeps its place with no words. */
export function toTeamChatMessages(rows: TeamChatRow[], names: Map<string, string>, currentUserId: string): TeamChatMessage[] {
  return rows.map((row) => {
    const isUrgans = row.author_kind === 'urgans';
    const authorName = isUrgans ? 'AI' : names.get(row.user_id || '') || 'Team member';
    return {
      id: row.id,
      authorKind: row.author_kind,
      userId: row.user_id,
      authorName,
      authorInitials: isUrgans ? 'AI' : getInitials(authorName),
      answeringName: row.answering_user_id ? names.get(row.answering_user_id) || null : null,
      kind: row.kind,
      content: row.deleted_at ? '' : row.content,
      change: row.kind === 'change' && !row.deleted_at ? readChange(row.change) : null,
      changeStatus: row.change_status,
      askedBy: row.asked_by,
      askedByName: row.asked_by ? names.get(row.asked_by) || null : null,
      createdAt: row.created_at,
      editedAt: row.edited_at,
      deleted: Boolean(row.deleted_at),
      isOwn: !isUrgans && row.user_id === currentUserId,
    };
  });
}

/** The newest page of a room (or the page before `before`), oldest first. */
export async function loadTeamChatPage(
  admin: SupabaseClient,
  room: TeamChatRoom,
  currentUserId: string,
  options: { before?: string | null; limit?: number } = {}
): Promise<{ messages: TeamChatMessage[]; hasMore: boolean }> {
  const limit = Math.min(Math.max(options.limit ?? TEAM_CHAT_PAGE_SIZE, 1), 200);
  let query = admin
    .from(TEAM_CHAT_TABLE)
    .select(COLUMNS)
    .eq(roomColumn(room), room.id)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(limit + 1);
  // lte, not lt: a message saved in the same instant as the oldest one on
  // screen is not skipped. The screen drops the ones it already has.
  if (options.before) query = query.lte('created_at', options.before);
  const { data, error } = await query;
  if (error) throw error;
  const rows = ((data || []) as TeamChatRow[]).slice(0, limit).reverse();
  const names = await nameMap(admin, rows.flatMap((row) => [row.user_id, row.answering_user_id, row.asked_by]));
  return { messages: toTeamChatMessages(rows, names, currentUserId), hasMore: (data || []).length > limit };
}

export async function loadTeamChatRow(admin: SupabaseClient, room: TeamChatRoom, messageId: string): Promise<TeamChatRow | null> {
  const { data } = await admin.from(TEAM_CHAT_TABLE).select(COLUMNS).eq('id', messageId).eq(roomColumn(room), room.id).maybeSingle();
  return (data as TeamChatRow | null) ?? null;
}

/** What UrgAns reads when it is asked in this room. */
export async function loadTeamChatHistory(admin: SupabaseClient, room: TeamChatRoom): Promise<ChappiMessage[]> {
  const { data, error } = await admin
    .from(TEAM_CHAT_TABLE)
    .select(COLUMNS)
    .eq(roomColumn(room), room.id)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(TEAM_CHAT_HISTORY_LIMIT);
  if (error) throw error;
  const rows = (data || []) as TeamChatRow[];
  const names = await nameMap(admin, rows.flatMap((row) => [row.user_id, row.asked_by]));
  return buildTeamChatHistory(rows, (id) => names.get(id) || 'Team member');
}

const roomFields = (room: TeamChatRoom) =>
  room.kind === 'rollout' ? { release_id: room.id, record_id: null } : { release_id: null, record_id: room.id };

export async function insertPersonMessage(
  admin: SupabaseClient,
  room: TeamChatRoom,
  userId: string,
  content: string
): Promise<string> {
  const { data, error } = await admin
    .from(TEAM_CHAT_TABLE)
    .insert({ ...roomFields(room), author_kind: 'person', user_id: userId, kind: 'text', content })
    .select('id')
    .single();
  if (error) throw error;
  return String((data as { id: string }).id);
}

export async function insertUrgansMessage(
  admin: SupabaseClient,
  room: TeamChatRoom,
  input: { content: string; answeringUserId: string }
): Promise<string | null> {
  const content = input.content.trim().slice(0, 8000);
  if (!content) return null;
  const { data, error } = await admin
    .from(TEAM_CHAT_TABLE)
    .insert({ ...roomFields(room), author_kind: 'urgans', answering_user_id: input.answeringUserId, kind: 'text', content })
    .select('id')
    .single();
  if (error) throw error;
  return String((data as { id: string }).id);
}

/**
 * Stores UrgAns's offer to change the plan. The action (tool and arguments) is
 * kept here so the yes can only ever run what was offered, and only for the
 * person who asked.
 */
export async function insertChangeMessage(
  admin: SupabaseClient,
  room: TeamChatRoom,
  input: { askedBy: string; pending: ChappiPendingConfirmation }
): Promise<string> {
  const { data, error } = await admin
    .from(TEAM_CHAT_TABLE)
    .insert({
      ...roomFields(room),
      author_kind: 'urgans',
      answering_user_id: input.askedBy,
      kind: 'change',
      content: '',
      change: {
        toolName: input.pending.toolName,
        args: input.pending.args,
        title: input.pending.title,
        detail: input.pending.detail ?? null,
        confirmLabel: input.pending.confirmLabel,
        cancelLabel: input.pending.cancelLabel ?? null,
      },
      change_status: 'pending',
      asked_by: input.askedBy,
    })
    .select('id')
    .single();
  if (error) throw error;
  return String((data as { id: string }).id);
}

/**
 * Moves a change card from pending to `to`, only if it is still pending and
 * was asked by `userId`. Zero rows means someone (or another tap) moved it
 * first, so the caller must not run the action.
 */
export async function moveChangeStatus(
  admin: SupabaseClient,
  room: TeamChatRoom,
  input: { messageId: string; userId: string; from: TeamChatChangeStatus; to: TeamChatChangeStatus }
): Promise<boolean> {
  const { data, error } = await admin
    .from(TEAM_CHAT_TABLE)
    .update({ change_status: input.to })
    .eq('id', input.messageId)
    .eq(roomColumn(room), room.id)
    .eq('kind', 'change')
    .eq('asked_by', input.userId)
    .eq('change_status', input.from)
    .select('id');
  if (error) throw error;
  return (data || []).length > 0;
}

/** The stored action on a change card, or null when it is not one. */
export function storedChangeAction(row: TeamChatRow): { toolName: string; args: Record<string, unknown> } | null {
  const change = row.change as { toolName?: unknown; args?: unknown } | null;
  if (!change || typeof change.toolName !== 'string' || !change.toolName) return null;
  const args = change.args && typeof change.args === 'object' && !Array.isArray(change.args) ? (change.args as Record<string, unknown>) : {};
  return { toolName: change.toolName, args };
}

export async function markTeamChatRead(admin: SupabaseClient, userId: string, room: TeamChatRoom): Promise<void> {
  await admin
    .from(TEAM_CHAT_READS_TABLE)
    .upsert({ user_id: userId, room_key: teamChatRoomKey(room), last_read_at: new Date().toISOString() }, { onConflict: 'user_id,room_key' });
}

/**
 * Tells every open screen on the room that something changed, through a
 * Supabase Realtime broadcast. It carries no words: each screen then reads the
 * room through the API, which checks access. Never throws; a screen that missed
 * it reads the room again when it comes back into view.
 */
export async function pingTeamChat(room: TeamChatRoom): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return;
  try {
    await fetch(`${url.replace(/\/$/, '')}/realtime/v1/api/broadcast`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ topic: teamChatTopic(room), event: 'changed', payload: {} }] }),
      signal: AbortSignal.timeout(4000),
    });
  } catch (error) {
    console.error('[team-chat] live ping failed', error instanceof Error ? error.message : error);
  }
}

/**
 * Pushes and emails the people a new message tags (@Name, @everyone). A plain
 * message sends nothing. Never throws: the message is already saved.
 */
export async function notifyTeamChatMessage(
  admin: SupabaseClient,
  input: { info: TeamChatRoomInfo; messageId: string; authorId: string; content: string }
): Promise<void> {
  try {
    const people = await loadTeamChatPeople(admin, input.info);
    const { userIds, everyone } = chatEmailRecipients({ content: input.content, people, authorId: input.authorId });
    if (!userIds.length) return;

    const authorProfile = (await loadProfilesByIds(admin, [input.authorId])).get(input.authorId);
    const authorLabel = chatNameFor(authorProfile) || 'Your teammate';
    const path = teamChatPath(input.info.room, input.info.artistId);
    const push = {
      ...buildChatMentionPush({
        authorName: authorLabel,
        releaseTitle: input.info.title,
        everyone,
        content: input.content,
        releaseId: input.info.room.id,
        messageId: input.messageId,
      }),
      url: path,
      tag: `team-chat-${input.messageId}`,
    };
    const byId = new Map(people.map((person) => [person.userId, person]));
    const message = chatEmailExcerpt(input.content);

    const sendOne = async (userId: string) => {
      const person = byId.get(userId);
      if (!person?.email) return;
      try {
        await sendEmail(admin, {
          templateId: 'chat_mention',
          to: person.email,
          props: { recipientName: person.name, authorLabel, releaseTitle: input.info.title, everyone, message, chatUrl: `${APP_URL}${path}` },
          trigger: everyone ? 'release_chat_everyone' : 'release_chat_mention',
          recipientUserId: userId,
          actorUserId: input.authorId,
          fromLabel: `${authorLabel} via Urganize`,
          idempotencyKey: `chat-${input.messageId}-${userId}`,
        });
      } catch (error) {
        console.error('[team-chat] email failed', error instanceof Error ? error.message : error);
      }
    };

    const pushSend = sendPushToUsers(admin, userIds, push).catch((error) => {
      console.error('[team-chat] push failed', error instanceof Error ? error.message : error);
    });
    if (isEmailConfigured()) {
      for (let i = 0; i < userIds.length; i += 4) await Promise.all(userIds.slice(i, i + 4).map(sendOne));
    }
    await pushSend;
  } catch (error) {
    console.error('[team-chat] notify failed', error instanceof Error ? error.message : error);
  }
}

/**
 * Unread counts for the rollouts a person can see, keyed by rollout id. Rooms
 * they cannot open are left out, so a count never leaks a rollout's activity.
 */
type SummaryRow = Pick<TeamChatRowLike, 'author_kind' | 'user_id' | 'kind' | 'content' | 'created_at'> & {
  release_id: string | null;
  record_id: string | null;
  deleted_at: string | null;
};

/**
 * New counts and the last thing said for many chats at once (#1504): the
 * buttons' counts and the artist page's list of chats. Only rooms this person
 * can open come back; the rest are left out, never an error. Reads the last 30
 * days, at most 2,000 messages per kind.
 */
export async function loadTeamChatSummaries(
  admin: SupabaseClient,
  user: User,
  input: { releaseIds: string[]; recordIds: string[] }
): Promise<Record<string, TeamChatRoomSummary>> {
  const releaseIds = Array.from(new Set(input.releaseIds)).slice(0, 100);
  const recordIds = Array.from(new Set(input.recordIds)).slice(0, 100);
  if (!releaseIds.length && !recordIds.length) return {};
  const access = await loadWorkspaceAccessContext(admin, user);

  const [{ data: releases }, { data: records }] = await Promise.all([
    releaseIds.length
      ? admin.from('releases').select('id,owner_user_id,artist_id,deleted_at').in('id', releaseIds)
      : Promise.resolve({ data: [] }),
    recordIds.length
      ? admin.from(RECORDS_TABLE).select('id,artist_id,workspace_id').in('id', recordIds)
      : Promise.resolve({ data: [] }),
  ]);
  const visibleReleases = ((releases || []) as Array<{ id: string; owner_user_id: string; artist_id: string | null; deleted_at: string | null }>)
    .filter((release) => !release.deleted_at)
    .filter(
      (release) =>
        decideReleaseAccess({
          releaseOwnerId: release.owner_user_id,
          releaseArtistId: String(release.artist_id || ''),
          releaseId: release.id,
          userId: user.id,
          access,
          write: false,
        }) !== 'not_found'
    )
    .map((release) => release.id);
  // The records rule, as resolveTeamChatRoom applies it to one project.
  const workspaceId = access.primaryWorkspaceId;
  const scope = workspaceId ? access.artistScopeByWorkspaceId[workspaceId] : null;
  const limitedToRollouts = workspaceId ? Boolean(access.releaseScopeByWorkspaceId[workspaceId]) : true;
  const visibleRecords = limitedToRollouts
    ? []
    : ((records || []) as Array<{ id: string; artist_id: string | null; workspace_id: string | null }>)
        .filter((record) => record.workspace_id === workspaceId && record.artist_id && (!scope || scope === record.artist_id))
        .map((record) => record.id);
  if (!visibleReleases.length && !visibleRecords.length) return {};

  const rooms: TeamChatRoom[] = [
    ...visibleReleases.map((id) => ({ kind: 'rollout' as const, id })),
    ...visibleRecords.map((id) => ({ kind: 'project' as const, id })),
  ];
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
  const columns = 'release_id,record_id,author_kind,user_id,kind,content,created_at,deleted_at';
  const recent = (column: 'release_id' | 'record_id', ids: string[]) =>
    ids.length
      ? admin
          .from(TEAM_CHAT_TABLE)
          .select(columns)
          .in(column, ids)
          .is('deleted_at', null)
          .gte('created_at', since)
          .order('created_at', { ascending: false })
          .limit(2000)
      : Promise.resolve({ data: [] });
  const [{ data: reads }, { data: rolloutRows }, { data: projectRows }] = await Promise.all([
    admin.from(TEAM_CHAT_READS_TABLE).select('room_key,last_read_at').eq('user_id', user.id).in('room_key', rooms.map(teamChatRoomKey)),
    recent('release_id', visibleReleases),
    recent('record_id', visibleRecords),
  ]);
  const lastRead = new Map(((reads || []) as Array<{ room_key: string; last_read_at: string }>).map((row) => [row.room_key, row.last_read_at]));
  const byRoom = new Map<string, SummaryRow[]>();
  for (const row of [...((rolloutRows || []) as SummaryRow[]), ...((projectRows || []) as SummaryRow[])]) {
    const key = row.release_id
      ? teamChatRoomKey({ kind: 'rollout', id: row.release_id })
      : row.record_id
        ? teamChatRoomKey({ kind: 'project', id: row.record_id })
        : null;
    if (!key) continue;
    const list = byRoom.get(key) ?? [];
    list.push(row);
    byRoom.set(key, list);
  }
  // Newest first, so [0] is the last thing said.
  const names = await nameMap(
    admin,
    Array.from(byRoom.values()).map((list) => (list[0]?.author_kind === 'person' ? list[0].user_id : null))
  );
  const out: Record<string, TeamChatRoomSummary> = {};
  for (const room of rooms) {
    const key = teamChatRoomKey(room);
    const list = byRoom.get(key) ?? [];
    const newest = list[0];
    out[key] = {
      unread: countTeamChatUnread(list, { userId: user.id, lastReadAt: lastRead.get(key) ?? null }),
      last: newest
        ? { text: teamChatPreview(newest, { userId: user.id, authorName: newest.user_id ? names.get(newest.user_id) ?? null : null }), at: newest.created_at }
        : null,
    };
  }
  return out;
}

/** Unread counts per rollout (the rollouts list's dots and the morning brief). */
export async function loadRolloutUnread(
  admin: SupabaseClient,
  user: User,
  releaseIds: string[]
): Promise<Record<string, number>> {
  const summaries = await loadTeamChatSummaries(admin, user, { releaseIds, recordIds: [] });
  const counts: Record<string, number> = {};
  for (const id of releaseIds) {
    const unread = summaries[teamChatRoomKey({ kind: 'rollout', id })]?.unread ?? 0;
    if (unread > 0) counts[id] = unread;
  }
  return counts;
}
