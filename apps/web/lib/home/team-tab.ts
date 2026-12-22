// The phone Team tab's two cards (#1621 step 6, mock docs/mocks/phone-three-tabs):
// Team chats and You delegated. Pure.

import { orderTeamChatRooms, teamChatRoomKey, type TeamChatRoom, type TeamChatRoomSummary } from '@/lib/team-chat';

/** Rows on each card; See all opens the rest. */
export const TEAM_TAB_LIMIT = 3;

/** The chats people talked in, newest talk first, at most three. A chat
 *  nobody has written in is left out: every drop has one, so listing them
 *  all would be a list of drops, not of talk. */
export function teamTabChats<T extends TeamChatRoom>(rooms: T[], summaries: Record<string, TeamChatRoomSummary>): T[] {
  return orderTeamChatRooms(rooms, summaries)
    .filter((room) => Boolean(summaries[teamChatRoomKey(room)]?.last))
    .slice(0, TEAM_TAB_LIMIT);
}

/** You delegated, cut to three rows; the count still says how many are open. */
export function teamTabDelegated<P extends { open: number; rows: readonly unknown[] }>(pick: P): P {
  return { ...pick, rows: pick.rows.slice(0, TEAM_TAB_LIMIT) };
}

/** Every chat the Team tab can show: one per drop, one per open project. */
export function teamTabRooms(input: {
  releases: { id: string; title: string }[];
  projects: { id: string; title: string }[];
}): (TeamChatRoom & { title: string })[] {
  return [
    ...input.releases.map((release) => ({ kind: 'rollout' as const, id: release.id, title: release.title })),
    ...input.projects.map((project) => ({ kind: 'project' as const, id: project.id, title: project.title })),
  ];
}
