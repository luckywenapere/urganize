// One team chat per rollout and per project, with UrgAns in it (2026-12-03, #1483).
//
// Pure, no I/O, client-safe. The server and the chat screen both read these, so
// they cannot disagree about what a room is, when UrgAns is being asked, what
// UrgAns reads, who can say yes to a change, or what counts as unread.
//
// Founder decisions (2 to 3 Dec 2026):
// - One shared chat per rollout and per project. Private chat with UrgAns is
//   the Assistant tab only.
// - UrgAns answers only when someone tags @UrgAns or taps Ask UrgAns.
// - When UrgAns offers to change the plan, only the person who asked can say
//   yes, and only if their role allows it (the tool itself checks the role).
// - @Name and @everyone notify; a plain message only shows as unread.

import type { ChappiMessage } from '@/lib/chappi/types';
import { projectHref } from '@/lib/artist-page';

export type TeamChatRoomKind = 'rollout' | 'project';

export type TeamChatRoom = { kind: TeamChatRoomKind; id: string };

/** How many recent messages UrgAns reads when it is asked. */
export const TEAM_CHAT_HISTORY_LIMIT = 30;

/** Longest message a person can send. Matches the table's check. */
export const TEAM_CHAT_MAX_LENGTH = 8000;

/** How many messages one page of the chat holds. */
export const TEAM_CHAT_PAGE_SIZE = 60;

/** The name the assistant is tagged by: Chappi since 21 Nov 2026 (#1554).
 *  @AI and @UrgAns, its earlier names, still work for old habits. */
export const URGANS_TAG = 'Chappi';
const OLD_TAGS = ['ai', 'urgans'];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isTeamChatRoomKind(value: unknown): value is TeamChatRoomKind {
  return value === 'rollout' || value === 'project';
}

/** A room from a request or a URL. Null unless the kind is known and the id is a uuid. */
export function parseTeamChatRoom(kind: unknown, id: unknown): TeamChatRoom | null {
  if (!isTeamChatRoomKind(kind)) return null;
  const value = typeof id === 'string' ? id.trim().toLowerCase() : '';
  return UUID_RE.test(value) ? { kind, id: value } : null;
}

/** 'rollout:<id>' or 'project:<id>': the read marker's key and the live channel's name. */
export function teamChatRoomKey(room: TeamChatRoom): string {
  return `${room.kind}:${room.id.toLowerCase()}`;
}

/** The Supabase Realtime topic a room's screens listen on. It carries no content. */
export function teamChatTopic(room: TeamChatRoom): string {
  return `team-chat:${teamChatRoomKey(room)}`;
}

const isNameChar = (char: string | undefined): boolean => Boolean(char) && /[\p{L}\p{N}_]/u.test(char as string);

function hasTag(content: string, name: string): boolean {
  const lower = content.toLowerCase();
  const tag = `@${name.toLowerCase()}`;
  let index = lower.indexOf(tag);
  while (index >= 0) {
    const before = content[index - 1];
    const after = content[index + tag.length];
    if (!isNameChar(before) && !isNameChar(after)) return true;
    index = lower.indexOf(tag, index + 1);
  }
  return false;
}

/** True when the message tags @Chappi (or the old @AI or @UrgAns): any case, a whole word, not inside an email. */
export function mentionsUrgAns(content: string): boolean {
  return hasTag(content, URGANS_TAG) || OLD_TAGS.some((tag) => hasTag(content, tag));
}

/** The Ask Chappi button: the message as sent, with @Chappi in front unless it is already tagged. */
export function withUrgAnsTag(content: string): string {
  const text = content.trim();
  if (!text) return text;
  return mentionsUrgAns(text) ? text : `@${URGANS_TAG} ${text}`;
}

export type TeamChatChangeStatus = 'pending' | 'confirmed' | 'declined' | 'failed';

/** What a change card shows. The action itself stays on the server. */
export type TeamChatChange = {
  title: string;
  detail: string | null;
  confirmLabel: string;
  cancelLabel: string | null;
};

/** A message as the chat screen gets it. */
export type TeamChatMessage = {
  id: string;
  authorKind: 'person' | 'urgans';
  userId: string | null;
  authorName: string;
  authorInitials: string;
  /** On an UrgAns message: whose question it answers. */
  answeringName: string | null;
  kind: 'text' | 'change';
  content: string;
  change: TeamChatChange | null;
  changeStatus: TeamChatChangeStatus | null;
  askedBy: string | null;
  askedByName: string | null;
  createdAt: string;
  editedAt: string | null;
  /** Deleted messages keep their place, with no words. */
  deleted: boolean;
  isOwn: boolean;
};

/** The parts of a stored row the rules below need. */
export type TeamChatRowLike = {
  id: string;
  author_kind: 'person' | 'urgans';
  user_id: string | null;
  kind: 'text' | 'change';
  content: string;
  change: unknown;
  change_status: TeamChatChangeStatus | null;
  asked_by: string | null;
  created_at: string;
  deleted_at?: string | null;
};

const changeTitle = (change: unknown): string => {
  if (!change || typeof change !== 'object') return 'A change to the plan';
  const title = (change as { title?: unknown }).title;
  return typeof title === 'string' && title.trim() ? title.trim() : 'A change to the plan';
};

const STATUS_WORDS: Record<TeamChatChangeStatus, string> = {
  pending: 'waiting for a yes',
  confirmed: 'done',
  declined: 'turned down',
  failed: 'tried and failed',
};

/**
 * What UrgAns reads when it is asked: the last TEAM_CHAT_HISTORY_LIMIT messages
 * of the room, oldest first. A person's message carries their name, because
 * several people talk in one chat. Deleted messages are left out. A change card
 * is told to the model as one line saying what was offered and what happened.
 * `rows` may come in any order.
 */
export function buildTeamChatHistory(
  rows: TeamChatRowLike[],
  nameFor: (userId: string) => string,
  limit = TEAM_CHAT_HISTORY_LIMIT
): ChappiMessage[] {
  const live = rows
    .filter((row) => !row.deleted_at)
    .sort((a, b) => (a.created_at === b.created_at ? a.id.localeCompare(b.id) : a.created_at < b.created_at ? -1 : 1))
    .slice(-limit);
  const history: ChappiMessage[] = [];
  for (const row of live) {
    if (row.kind === 'change') {
      const who = row.asked_by ? nameFor(row.asked_by) : 'someone';
      history.push({
        id: row.id,
        role: 'assistant',
        content: `[I offered ${who}: ${changeTitle(row.change)}. Status: ${STATUS_WORDS[row.change_status ?? 'pending']}.]`,
      });
      continue;
    }
    const text = row.content.trim();
    if (!text) continue;
    if (row.author_kind === 'urgans') {
      history.push({ id: row.id, role: 'assistant', content: text });
    } else {
      const name = row.user_id ? nameFor(row.user_id) : 'A teammate';
      history.push({ id: row.id, role: 'user', content: `${name}: ${text}` });
    }
  }
  return history;
}

/** Added to UrgAns's instructions for a turn in a team chat. */
export function teamChatPrompt(input: { room: TeamChatRoom; title: string; askerName: string }): string {
  const place = input.room.kind === 'rollout' ? `the drop "${input.title}"` : `the project "${input.title}"`;
  return [
    `You are in the team chat for ${place}. Several people from the team talk here, and every message shows who wrote it as "Name: message".`,
    `${input.askerName} tagged you. Answer ${input.askerName}, briefly, and remember the whole team reads your answer.`,
    `Only ${input.askerName} can say yes to a change you offer, so speak to them when you offer one. Never reveal anything from anyone's private Assistant chat; you cannot see those here.`,
  ].join(' ');
}

/** Who can say yes (or no) to a change card: the person who asked, while it waits. */
export function canDecideChange(row: Pick<TeamChatRowLike, 'kind' | 'asked_by' | 'change_status'>, userId: string): boolean {
  return row.kind === 'change' && row.change_status === 'pending' && Boolean(userId) && row.asked_by === userId;
}

/** Only the writer edits a message, and only their own words. */
export function canEditTeamChatMessage(row: Pick<TeamChatRowLike, 'author_kind' | 'user_id' | 'kind' | 'deleted_at'>, userId: string): boolean {
  return !row.deleted_at && row.author_kind === 'person' && row.kind === 'text' && Boolean(userId) && row.user_id === userId;
}

/** The writer deletes their own words; the team's owner can delete any message. */
export function canDeleteTeamChatMessage(
  row: Pick<TeamChatRowLike, 'author_kind' | 'user_id' | 'kind' | 'deleted_at'>,
  input: { userId: string; isTeamOwner: boolean }
): boolean {
  if (row.deleted_at || !input.userId) return false;
  if (input.isTeamOwner) return true;
  return canEditTeamChatMessage(row, input.userId);
}

/**
 * Messages someone has not read yet: written after they last read the room, by
 * someone else (UrgAns counts), and not deleted. No read marker means every
 * message from others is new.
 */
export function countTeamChatUnread(
  rows: Array<Pick<TeamChatRowLike, 'author_kind' | 'user_id' | 'created_at' | 'deleted_at'>>,
  input: { userId: string; lastReadAt: string | null }
): number {
  const since = input.lastReadAt ? Date.parse(input.lastReadAt) : Number.NEGATIVE_INFINITY;
  let count = 0;
  for (const row of rows) {
    if (row.deleted_at) continue;
    if (row.author_kind === 'person' && row.user_id === input.userId) continue;
    const at = Date.parse(row.created_at);
    if (Number.isFinite(at) && at > since) count += 1;
  }
  return count;
}

/** One chat's line in a list of chats (#1504): its new count and what was said last. */
export type TeamChatRoomSummary = {
  unread: number;
  last: { text: string; at: string } | null;
};

const PREVIEW_MAX = 90;

/**
 * What a list of chats shows under a chat's name: who said the newest message
 * and its first words. "You" for your own. A change card reads as the AI
 * offering one. Deleted messages are skipped by the caller.
 */
export function teamChatPreview(
  row: Pick<TeamChatRowLike, 'author_kind' | 'user_id' | 'kind' | 'content'>,
  input: { userId: string; authorName: string | null }
): string {
  const who = row.author_kind === 'urgans' ? URGANS_TAG : row.user_id === input.userId ? 'You' : input.authorName?.trim() || 'Someone';
  const words =
    row.kind === 'change'
      ? 'offered a change to the plan.'
      : row.content.replace(/\s+/g, ' ').trim();
  const line = row.kind === 'change' ? `${who} ${words}` : `${who}: ${words}`;
  return line.length > PREVIEW_MAX ? `${line.slice(0, PREVIEW_MAX - 1).trimEnd()}…` : line;
}

/**
 * A list of chats in the order to show it (#1504): newest talk first; chats
 * nobody has written in yet keep the order they came in, after them.
 */
export function orderTeamChatRooms<T extends TeamChatRoom>(rooms: T[], summaries: Record<string, TeamChatRoomSummary>): T[] {
  return rooms
    .map((room, index) => ({ room, index, at: summaries[teamChatRoomKey(room)]?.last?.at ?? null }))
    .sort((a, b) => {
      if (a.at && b.at) return b.at.localeCompare(a.at) || a.index - b.index;
      if (a.at) return -1;
      if (b.at) return 1;
      return a.index - b.index;
    })
    .map((entry) => entry.room);
}

/** The morning brief's line for unread team chats, or null when nothing is new. */
export function teamChatBriefLine(rooms: Array<{ title: string; unread: number }>): string | null {
  const withNew = rooms.filter((room) => room.unread > 0 && room.title.trim()).sort((a, b) => b.unread - a.unread);
  if (!withNew.length) return null;
  const part = (room: { title: string; unread: number }) =>
    `${room.unread} new message${room.unread === 1 ? '' : 's'} in ${room.title.trim()}`;
  if (withNew.length === 1) return `${part(withNew[0])}.`;
  if (withNew.length === 2) return `${part(withNew[0])} and ${withNew[1].unread} in ${withNew[1].title.trim()}.`;
  const rest = withNew.length - 2;
  return `${part(withNew[0])}, ${withNew[1].unread} in ${withNew[1].title.trim()} and more in ${rest} other chat${rest === 1 ? '' : 's'}.`;
}

/**
 * Where a team chat notification takes you: a rollout's chat on the Rollouts
 * page (which forwards a computer to the Assistant's column), or the project's
 * own page with its chat open.
 */
export function teamChatPath(room: TeamChatRoom, projectArtistId?: string | null): string {
  // Since #1504 a rollout's chat opens on the rollout page itself, beside the plan.
  if (room.kind === 'rollout') return `/home?release=${encodeURIComponent(room.id)}&chat=1`;
  if (!projectArtistId) return '/artistes';
  return `${projectHref(projectArtistId, room.id)}?chat=1`;
}

/**
 * The screen's list after a read: the incoming page wins for any message it
 * holds (an edit, a delete, a change card answered), earlier pages already
 * loaded are kept, and the list stays oldest first.
 */
export function mergeTeamChatMessages(current: TeamChatMessage[], incoming: TeamChatMessage[]): TeamChatMessage[] {
  const byId = new Map<string, TeamChatMessage>();
  for (const message of current) byId.set(message.id, message);
  for (const message of incoming) byId.set(message.id, message);
  return Array.from(byId.values()).sort((a, b) =>
    a.createdAt === b.createdAt ? a.id.localeCompare(b.id) : a.createdAt < b.createdAt ? -1 : 1
  );
}

/** What a change card says at its foot, for everyone but the asker while it waits. */
export function changeFootLine(message: Pick<TeamChatMessage, 'changeStatus' | 'askedByName' | 'askedBy'>, userId: string | null): string {
  const mine = Boolean(userId) && message.askedBy === userId;
  const who = mine ? 'You' : message.askedByName || 'They';
  switch (message.changeStatus) {
    case 'confirmed':
      return `${who} said yes. Done in the plan.`;
    case 'declined':
      return `${who} said not now.`;
    case 'failed':
      return 'This change could not be made.';
    default:
      return mine ? 'Waiting for your yes.' : `Waiting for ${message.askedByName || 'them'} to say yes.`;
  }
}

/**
 * The team chat switch: on unless NEXT_PUBLIC_FEATURE_TEAM_CHAT is 'false'.
 * Off brings back each person's private rollout and project chats.
 */
export const isTeamChatOn = (): boolean => process.env.NEXT_PUBLIC_FEATURE_TEAM_CHAT !== 'false';
