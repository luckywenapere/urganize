'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { authHeaders } from '@/components/press-kits/press-kit-client';
import { useTaskUI } from '@/components/tasks/TaskUIProvider';
import { HOME_CARD, HOME_ROW_RULE, HOME_RULE } from '@/components/home-desktop/home-style';
import { buildTeamFeed, type TeamFeedEvent, type TeamFeedLine } from '@/lib/home/team-feed';
import { initialsFor } from '@/lib/swipe-nav';
import { displayReleaseTitle } from '@/types/releases';
import { useReleaseStore } from '@/stores/useReleaseStore';

type FeedPayload = {
  events: TeamFeedEvent[];
  tasks: Record<string, { title: string; releaseId: string | null }>;
  people: Record<string, string>;
};

/**
 * What your team did (#1613 mock, #1621 step 4): one glass card, Today and
 * Yesterday, one line per person, per rollout, per day. A line opens its
 * newest activity; a release-day line opens the rollout. Grey avatars.
 */
export function TeamFeedCard({ viewerId, today }: { viewerId: string; today: string }) {
  const releases = useReleaseStore((state) => state.releases);
  const [payload, setPayload] = useState<FeedPayload | null>(null);
  const router = useRouter();
  const { openTask } = useTaskUI();

  useEffect(() => {
    if (!viewerId) return;
    let live = true;
    void (async () => {
      const headers = await authHeaders();
      const empty: FeedPayload = { events: [], tasks: {}, people: {} };
      if (!headers) {
        if (live) setPayload(empty);
        return;
      }
      try {
        const response = await fetch('/api/home/team-feed', { headers, cache: 'no-store' });
        const data = response.ok ? ((await response.json()) as FeedPayload) : empty;
        if (live) setPayload(data);
      } catch {
        if (live) setPayload(empty);
      }
    })();
    return () => {
      live = false;
    };
  }, [viewerId, today]);

  const feed = useMemo(() => {
    if (!payload) return null;
    return buildTeamFeed({
      viewerId,
      today,
      events: payload.events,
      tasks: payload.tasks,
      people: payload.people,
      releases: releases.map((release) => ({
        id: release.id,
        title: displayReleaseTitle(release.title),
        artistName: release.artistName,
        releaseDate: release.releaseDate ?? null,
      })),
    });
  }, [payload, releases, viewerId, today]);

  if (!feed) return <TeamFeedSkeleton />;

  const open = (line: TeamFeedLine) => {
    if (line.taskId) openTask(line.taskId);
    else router.push(`/home?release=${encodeURIComponent(line.releaseId)}`);
  };

  return (
    <section className={`${HOME_CARD} !px-5`} aria-label="What your team did" data-home-team-feed>
      <h2 className={`border-b ${HOME_RULE} pb-2.5 font-display text-[20px] font-normal leading-6 text-content-primary`}>
        What your team did
      </h2>
      {feed.length === 0 ? (
        <p className="py-5 text-[15px] leading-[22px] text-content-secondary">Nothing from your team yet today.</p>
      ) : (
        feed.map((group) => (
          <div key={group.day}>
            <p className="pb-1 pt-3 text-[13px] leading-[18px] text-content-secondary">{group.day}</p>
            <ul>
              {group.lines.map((line) => (
                <li key={line.id} className={`border-t ${HOME_ROW_RULE} first:border-t-0`}>
                  <button
                    type="button"
                    onClick={() => open(line)}
                    className="motion-focus flex w-full min-w-0 items-center gap-3 rounded-md py-2.5 text-left"
                  >
                    <span
                      aria-hidden="true"
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-content-primary/[0.08] text-[11px] font-semibold text-content-primary/70"
                    >
                      {line.person ? initialsFor(line.person) : '♪'}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] leading-5 text-content-primary">{line.text}</span>
                      <span className="block truncate text-[13px] leading-[18px] text-content-secondary">{line.sub}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}

const BAR = 'animate-pulse rounded-full bg-bg-hover';

/** The card's shape while it loads: the title, a day label, three lines. */
export function TeamFeedSkeleton() {
  return (
    <div className={`${HOME_CARD} !px-5`} aria-busy="true">
      <div className={`border-b ${HOME_RULE} pb-2.5`}>
        <span className="flex h-6 items-center">
          <span className={`block h-4 w-40 ${BAR}`} />
        </span>
      </div>
      <span className="flex h-[18px] items-center pt-3 pb-1 box-content">
        <span className={`block h-3 w-12 ${BAR}`} />
      </span>
      {[0, 1, 2].map((row) => (
        <div key={row} className={`flex items-center gap-3 border-t ${HOME_ROW_RULE} py-2.5 first:border-t-0`}>
          <span className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-bg-hover" />
          <span className="min-w-0 flex-1">
            <span className="flex h-5 items-center">
              <span className={`block h-3.5 ${row % 2 ? 'w-44' : 'w-56'} ${BAR}`} />
            </span>
            <span className="flex h-[18px] items-center">
              <span className={`block h-3 w-32 ${BAR}`} />
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}
