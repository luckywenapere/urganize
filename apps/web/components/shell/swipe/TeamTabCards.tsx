'use client';

import { useEffect, useMemo, useState } from 'react';
import { authHeaders } from '@/components/press-kits/press-kit-client';
import { getInitials } from '@/lib/tasks';
import { countDelegatedPeople, selectDelegated } from '@/lib/home-desktop/tasks';
import { TEAM_TAB_LIMIT, teamTabChats, teamTabDelegated, teamTabRooms } from '@/lib/home/team-tab';
import { lagosToday } from '@/lib/next-records';
import { TEAM_HREF } from '@/lib/team-page';
import { isTeamChatOn, teamChatRoomKey } from '@/lib/team-chat';
import { useAuthStore } from '@/lib/auth-store';
import { displayReleaseTitle } from '@/types/releases';
import { useReleaseStore } from '@/stores/useReleaseStore';
import { useTaskStore } from '@/stores/useTaskStore';
import { useTeamChatPanelStore } from '@/stores/useTeamChatPanelStore';
import { HOME_CARD, HOME_ROW_RULE, HOME_RULE } from '@/components/home-desktop/home-style';
import { DelegatedCard, type HomeTaskPerson, type HomeTaskPlace } from '@/components/home-desktop/HomeTaskCards';
import { TEAM_INVITE_HREF } from '@/components/home-desktop/HomeTeamRow';
import { useTeamPage } from '@/components/team/useTeamPage';
import { useTeamChatSummaries } from '@/components/team-chat/useTeamChatSummaries';

/**
 * The phone Team tab's two cards under the people (#1621 step 6, mock
 * docs/mocks/phone-three-tabs): the drop and project chats people talked in, newest first,
 * and what you handed out. Each keeps three rows.
 */
export function TeamTabCards() {
  return (
    <div className="flex flex-col gap-4 pb-6 pt-4" data-team-tab-cards>
      {isTeamChatOn() ? <TeamChatsCard /> : null}
      <DelegatedTabCard />
    </div>
  );
}

function TeamChatsCard() {
  const releases = useReleaseStore((state) => state.releases);
  // Open projects have their own chats too (#1621); they are not in any store.
  const [projects, setProjects] = useState<{ id: string; title: string }[]>([]);
  useEffect(() => {
    let live = true;
    void (async () => {
      const headers = await authHeaders();
      if (!headers) return;
      try {
        const response = await fetch('/api/home/open-projects', { headers, cache: 'no-store' });
        if (!response.ok) return;
        const data = (await response.json()) as { projects?: { id: string; title: string }[] };
        if (live) setProjects(data.projects ?? []);
      } catch {
        // Drop chats still show.
      }
    })();
    return () => {
      live = false;
    };
  }, []);
  const rooms = useMemo(
    () =>
      teamTabRooms({
        releases: releases.map((release) => ({ id: release.id, title: displayReleaseTitle(release.title) })),
        projects,
      }),
    [releases, projects]
  );
  const { summaries, loaded, clear } = useTeamChatSummaries(rooms);
  const openChat = useTeamChatPanelStore((state) => state.open);
  const shown = teamTabChats(rooms, summaries);

  if (!loaded && rooms.length) return <TeamChatsSkeleton />;

  return (
    <section className={`${HOME_CARD} !px-5`} aria-label="Team chats" data-team-chats>
      <h2 className={`border-b ${HOME_RULE} pb-2.5 font-display text-[20px] font-normal leading-6 text-content-primary`}>
        Team chats
      </h2>
      {shown.length === 0 ? (
        <p className="py-5 text-[15px] leading-[22px] text-content-secondary">
          No messages yet. Each drop has its own team chat.
        </p>
      ) : (
        <ul>
          {shown.map((room) => {
            const summary = summaries[teamChatRoomKey(room)];
            const unread = summary?.unread ?? 0;
            return (
              <li key={teamChatRoomKey(room)} className={`border-t ${HOME_ROW_RULE} first:border-t-0`}>
                <button
                  type="button"
                  onClick={() => {
                    clear(room);
                    openChat(room);
                  }}
                  className="motion-focus flex w-full min-w-0 items-center gap-3 rounded-md py-2.5 text-left"
                >
                  <span
                    aria-hidden="true"
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-content-primary/[0.08] text-[11px] font-semibold text-content-primary/70"
                  >
                    {getInitials(room.title).slice(0, 2)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] leading-5 text-content-primary">{room.title}</span>
                    <span className="block truncate text-[13px] leading-[18px] text-content-secondary">{summary?.last?.text}</span>
                  </span>
                  {unread ? (
                    <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-content-primary px-1.5 text-[11px] font-semibold tabular-nums text-bg-base">
                      <span className="sr-only">New messages: </span>
                      {unread > 99 ? '99+' : unread}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

const BAR = 'animate-pulse rounded-full bg-bg-hover';

function TeamChatsSkeleton() {
  return (
    <div className={`${HOME_CARD} !px-5`} aria-busy="true">
      <div className={`border-b ${HOME_RULE} pb-2.5`}>
        <span className="flex h-6 items-center">
          <span className={`block h-4 w-28 ${BAR}`} />
        </span>
      </div>
      {Array.from({ length: TEAM_TAB_LIMIT }, (_, row) => (
        <div key={row} className={`flex items-center gap-3 border-t ${HOME_ROW_RULE} py-2.5 first:border-t-0`}>
          <span className="h-8 w-8 shrink-0 animate-pulse rounded-lg bg-bg-hover" />
          <span className="min-w-0 flex-1">
            <span className="flex h-5 items-center">
              <span className={`block h-3.5 w-32 ${BAR}`} />
            </span>
            <span className="flex h-[18px] items-center">
              <span className={`block h-3 w-48 ${BAR}`} />
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}

function DelegatedTabCard() {
  const viewerId = useAuthStore((state) => state.user?.id ?? '');
  const tasks = useTaskStore((state) => state.tasks);
  const releases = useReleaseStore((state) => state.releases);
  const { data: team } = useTeamPage();
  const today = lagosToday();

  const places = useMemo(() => {
    const map = new Map<string, HomeTaskPlace>();
    for (const release of releases) map.set(release.id, { title: release.title, artistName: release.artistName });
    return map;
  }, [releases]);
  const ownedReleaseIds = useMemo(
    () => new Set(releases.filter((release) => release.ownerUserId === viewerId).map((release) => release.id)),
    [releases, viewerId]
  );
  const pick = useMemo(
    () => teamTabDelegated(selectDelegated(tasks, viewerId, ownedReleaseIds, today)),
    [tasks, viewerId, ownedReleaseIds, today]
  );
  const holders = useMemo(() => countDelegatedPeople(tasks, viewerId, ownedReleaseIds), [tasks, viewerId, ownedReleaseIds]);
  const people = useMemo(() => {
    const map = new Map<string, HomeTaskPerson>();
    for (const person of team?.people ?? []) {
      if (person.userId) map.set(person.userId, { name: person.name, photoUrl: person.avatarUrl });
    }
    return map;
  }, [team]);
  const activeCount = team ? team.people.filter((person) => person.status === 'active').length : null;

  return (
    <div className={`${HOME_CARD} !px-5`} data-team-delegated>
      <DelegatedCard
        title="You delegated"
        pick={pick}
        today={today}
        places={places}
        seeAllHref={TEAM_HREF}
        people={people}
        holders={holders}
        alone={activeCount === 1}
        inviteHref={team?.viewer.canManage ? TEAM_INVITE_HREF : null}
      />
    </div>
  );
}
