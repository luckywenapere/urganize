'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ChevronRight, Plus } from '@/components/icons';
import { ChappiConversation } from '@/components/chappi/ChappiConversation';
import { ErrorBoundary } from '@/components/app/ErrorBoundary';
import { RolloutCreateFlow } from '@/components/releases/RolloutCreateFlow';
import { reportBoundaryError } from '@/lib/report-boundary-error';
import { isChappiHistoryEnabled } from '@/lib/chappi/history-flag';
import { rolloutSessionIdFor } from '@/lib/rollout-session';
import { orderRolloutChats } from '@/lib/assistant-chats';
import { formatRelativeTime } from '@/lib/relative-time';
import { useAuthStore } from '@/lib/auth-store';
import { displayReleaseTitle } from '@/types/releases';
import type { ExecutionRelease } from '@/lib/execution-types';
import { useChappiStore } from '@/stores/useChappiStore';
import { prefetchChat, showRolloutSession, useChappiHistoryStore } from '@/stores/useChappiHistoryStore';
import { shouldBackgroundPrefetch } from '@/lib/connection';
import { useReleaseStore } from '@/stores/useReleaseStore';
import { useSessionsViewStore } from '@/stores/useSessionsViewStore';
import { TeamChat } from '@/components/team-chat/TeamChat';
import { useRolloutUnread } from '@/components/team-chat/useRolloutUnread';
import { isTeamChatOn } from '@/lib/team-chat';

// One shared chat per rollout (#1483). Off brings back each person's private one.
const TEAM_CHAT = isTeamChatOn();
const HISTORY_ENABLED = isChappiHistoryEnabled() && !TEAM_CHAT;

const typeLabel = (release: ExecutionRelease) =>
  release.releaseType === 'ep' ? 'EP' : release.releaseType === 'album' ? 'Album' : 'Single';

export function Cover({ release, size }: { release: ExecutionRelease; size: number }) {
  const url = release.coverThumbUrl || release.coverArtUrl || null;
  const box = { width: size, height: size };
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" style={box} className="shrink-0 rounded-lg object-cover" />;
  }
  return (
    <span aria-hidden="true" style={box} className="grid shrink-0 place-items-center rounded-lg bg-bg-hover font-display text-sm text-content-secondary">
      {displayReleaseTitle(release.title).slice(0, 2).toUpperCase()}
    </span>
  );
}

/**
 * The Sessions tab (Nov 2, 2026, founder call; mock docs/mocks/sessions): one
 * session per rollout. The list is the rollouts themselves, with no "new
 * session" button, because a session only comes with a rollout. Opening one
 * shows that rollout's own chat full page, scoped to it. Home and the Assistant
 * tab keep talking to Main.
 *
 * There is one conversation store, so the chat is drawn only while this tab is
 * the one on screen: whichever tab arrives loads its own chat (the Assistant
 * loads Main, this tab loads the open rollout's session).
 */
/**
 * `split` (Nov 2, 2026, computer layout, founder approved docs/mocks/desktop-nav):
 * the rollouts list on the left and the open rollout's chat on the right, with
 * the chat's own box. Used by the /dashboard/sessions page outside the swipe
 * shell; below lg it shows one of the two at a time, like the phone.
 */
export function SessionsPane({ active, split = false }: { active: boolean; split?: boolean }) {
  const releaseId = useSessionsViewStore((state) => state.releaseId);
  const openSession = useSessionsViewStore((state) => state.open);
  const setPinnedScope = useSessionsViewStore((state) => state.setPinnedScope);
  const setReadyFor = useSessionsViewStore((state) => state.setReadyFor);
  const nextCursor = useChappiHistoryStore((state) => state.nextCursor);
  const loadMore = useChappiHistoryStore((state) => state.loadMore);
  const releases = useReleaseStore((state) => state.releases);
  const loadCommandCenter = useReleaseStore((state) => state.loadCommandCenter);
  const summaries = useChappiHistoryStore((state) => state.summaries);
  const loadList = useChappiHistoryStore((state) => state.loadList);
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    void loadCommandCenter();
  }, [loadCommandCenter]);

  useEffect(() => {
    if (active && HISTORY_ENABLED) void loadList();
  }, [active, loadList]);

  // Every saved chat is needed to tell which rollouts have a session, so the
  // older pages load too (Codex review on #1022).
  useEffect(() => {
    if (active && HISTORY_ENABLED && nextCursor) void loadMore();
  }, [active, nextCursor, loadMore]);

  const release = releaseId ? releases.find((entry) => entry.id === releaseId) ?? null : null;

  // Arriving on a session: put its chat on screen and pin the rollout.
  useEffect(() => {
    if (!active || !releaseId) {
      setReadyFor(null);
      return;
    }
    // A team chat reads its own room; the private chat store is not involved.
    if (TEAM_CHAT) {
      setReadyFor(releaseId);
      return;
    }
    let live = true;
    setReadyFor(null);
    void showRolloutSession(releaseId).then(() => {
      if (live) setReadyFor(releaseId);
    });
    useChappiStore.getState().setScopedReleaseId(releaseId);
    setPinnedScope(true);
    return () => {
      live = false;
    };
  }, [active, releaseId, setPinnedScope, setReadyFor]);

  const lastById = useMemo(() => {
    const map = new Map<string, string>();
    for (const chat of summaries) map.set(chat.id, chat.lastMessageAt);
    return map;
  }, [summaries]);

  const rows = useMemo(() => {
    const withLast = releases.map((entry) => {
      const id = rolloutSessionIdFor(userId, entry.id);
      return { release: entry, last: id ? lastById.get(id) ?? null : null, releaseDate: entry.releaseDate ?? null };
    });
    // Sessions you have used come first, newest chat on top; then the rest by
    // release date (lib/assistant-chats.ts, shared with the Assistant).
    return orderRolloutChats(withLast);
  }, [releases, lastById, userId]);

  // Read the top few rollout chats ahead of a tap, so opening one after a
  // reload does not wait (Nov 2, 2026). Only chats that have messages, never on
  // Data Saver or a slow link.
  const toPrefetch = rows
    .filter((row) => row.last)
    .slice(0, 3)
    .map((row) => rolloutSessionIdFor(userId, row.release.id))
    .filter((id): id is string => Boolean(id))
    .join(',');
  useEffect(() => {
    if (!active || releaseId || !toPrefetch || !shouldBackgroundPrefetch()) return;
    for (const id of toPrefetch.split(',')) prefetchChat(id);
  }, [active, releaseId, toPrefetch]);

  const { unread, clear: clearUnread } = useRolloutUnread(TEAM_CHAT ? releases.map((entry) => entry.id) : []);
  useEffect(() => {
    if (releaseId) clearUnread(releaseId);
  }, [releaseId, clearUnread]);

  const title = release ? displayReleaseTitle(release.title) : 'Session';
  const sessionView = releaseId ? (
      <div className="swipe-urgans flex h-full min-h-0 flex-col px-5">
        <div className="flex shrink-0 items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => openSession(null)}
            aria-label="Back to Rollouts"
            className={`motion-focus motion-press ${split ? 'lg:hidden ' : ''}grid h-10 w-10 shrink-0 place-items-center rounded-full border border-stroke-default bg-bg-surface text-content-secondary`}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <h2 className="truncate font-display text-xl text-content-primary">{title}</h2>
            {release ? <p className="text-xs text-content-tertiary">{typeLabel(release)} · {release.artistName}</p> : null}
          </div>
        </div>
        <div className={`swipe-urgans-body ${TEAM_CHAT ? 'team-chat-body' : ''} min-h-0 flex-1 pt-3`}>
          {active && TEAM_CHAT ? (
            <ErrorBoundary name="swipe-team-chat" onError={reportBoundaryError}>
              <div className="flex h-full min-h-0 flex-col">
                <TeamChat key={releaseId} room={{ kind: 'rollout', id: releaseId }} title={title} />
              </div>
            </ErrorBoundary>
          ) : active ? (
            <ErrorBoundary name="swipe-sessions-conversation" onError={reportBoundaryError}>
              <ChappiConversation
                onNewRelease={() => setCreateOpen(true)}
                headingLevel="h2"
                emptyHero={{
                  title: `What do you need for ${title}?`,
                  subtitle: 'This chat stays on this rollout. Ask anything about it.',
                  prompts: [`What's left before ${title} drops?`, `Who still owes me something on ${title}?`, `Draft the pitch for ${title}`],
                }}
                externalComposer={!split}
              />
            </ErrorBoundary>
          ) : null}
        </div>
        <RolloutCreateFlow open={createOpen} onClose={() => setCreateOpen(false)} />
      </div>
  ) : null;

  const listView = (
    <div className="swipe-page mx-auto w-full max-w-[40rem] px-5">
      <p className="mb-1 mt-3 text-sm text-content-secondary">
        {TEAM_CHAT ? 'One team chat for each rollout. Everyone on the rollout sees it.' : 'One chat for each rollout.'}
      </p>
      {rows.length === 0 ? (
        <p className="mt-6 text-sm text-content-secondary">No rollouts yet. Plan one and its chat shows here.</p>
      ) : (
        <ul>
          {rows.map(({ release: entry, last }) => (
            <li key={entry.id} className="border-b border-content-primary/[0.07] last:border-b-0">
              <button
                type="button"
                onClick={() => openSession(entry.id)}
                className="motion-focus flex min-h-[72px] w-full items-center gap-3.5 px-1.5 py-2 text-left"
              >
                <Cover release={entry} size={44} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px] font-semibold text-content-primary">
                    {displayReleaseTitle(entry.title)}
                  </span>
                  <span className="block truncate text-[13px] text-content-tertiary">
                    {TEAM_CHAT
                      ? `${typeLabel(entry)}${entry.artistName ? ` · ${entry.artistName}` : ''}${unread[entry.id] ? ` · ${unread[entry.id]} new` : ''}`
                      : `${typeLabel(entry)} · ${last ? `Last message ${formatRelativeTime(last)}` : 'No messages yet'}`}
                  </span>
                </span>
                {TEAM_CHAT && unread[entry.id] ? (
                  <span className="size-2.5 shrink-0 rounded-full bg-brand" aria-label="New messages" />
                ) : null}
                <ChevronRight className="h-[18px] w-[18px] shrink-0 text-content-primary/35" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={() => setCreateOpen(true)}
        className="motion-focus motion-press mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-stroke-strong px-4 text-sm font-semibold text-content-primary"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        Plan a new rollout
      </button>
      <RolloutCreateFlow open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );

  if (split) {
    return (
      <div className="grid h-full min-h-0 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className={`${releaseId ? 'hidden lg:block' : ''} min-h-0 overflow-y-auto lg:border-r lg:border-stroke-subtle`}>{listView}</div>
        {sessionView ? (
          <div className="flex min-h-0 flex-col py-3">{sessionView}</div>
        ) : (
          <div className="hidden place-items-center text-sm text-content-tertiary lg:grid">Pick a rollout to open its chat.</div>
        )}
      </div>
    );
  }
  return sessionView ?? listView;
}
