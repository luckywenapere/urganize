'use client';

import { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { SkeletonBlock } from './SkeletonBlock';

const CHAPPI_ENABLED = process.env.NEXT_PUBLIC_FEATURE_CHAPPI === 'true';

// False on the server and in the hydration render, so the portal below never
// makes the two disagree (the same trick HomeAskBar uses).
const subscribeNever = () => () => undefined;
const useInBrowser = () =>
  useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false
  );

/**
 * The Opportunities card at the top of Home (OpportunitiesCard): the chip on
 * the top edge, then three rows (a title over a one-line meta) and the See all
 * row under a divider. Exported so the card draws this same shape while its own
 * data loads, and Home does not change height when it lands.
 */
export function OpportunitiesBlockSkeleton() {
  return (
    <div aria-hidden="true" className="relative pt-3.5">
      <div className="relative z-10 rounded-2xl border border-stroke-default bg-bg-surface px-4 pb-2 pt-6">
        <div className="divide-y divide-stroke-subtle">
          {['w-3/4', 'w-2/3', 'w-4/5'].map((width) => (
            <div key={width} className="flex min-h-11 items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <SkeletonBlock className={`h-4 rounded-md ${width}`} />
                <SkeletonBlock className="mt-2 h-3 w-1/2 rounded-md" />
              </div>
              <SkeletonBlock className="h-4 w-4 shrink-0 rounded-md" />
            </div>
          ))}
        </div>
        <div className="flex min-h-11 items-center justify-end border-t border-stroke-subtle pt-1">
          <SkeletonBlock className="h-4 w-16 rounded-md" />
        </div>
      </div>
      <SkeletonBlock className="absolute left-3 top-0 z-20 h-7 w-28 rounded-full" />
    </div>
  );
}

/**
 * The left column, drawn to Home's golden layout B (URG-356, URG-364): the
 * greeting (date, then "Good morning, Name.") with the bell top right, the
 * golden One Thing card. The rollout header with its phase bars and faces, and
 * the rows under the card (Done, Waiting, grants), are gone (2026-10-26). Every
 * box takes the real block's classes and line boxes (HomeGreeting, OneThing),
 * so nothing moves when Home lands. Guarded by
 * lib/home-skeleton-parity-guard.test.ts.
 */
function HomeColumnBlocks() {
  return (
    <div className="flex flex-col" data-skeleton="home-column">
      <div className="flex items-start justify-between gap-3" data-skeleton="greeting">
        <div className="min-w-0 flex-1">
          {/* The date: font-mono text-[11px] at leading 1.5. */}
          <div className="flex h-[1.03125rem] items-center" data-skeleton="date">
            <SkeletonBlock className="h-2.5 w-24 rounded-sm" />
          </div>
          {/* h1: mt-2, text-[1.875rem] leading-[1.15] is a 34.5px line. */}
          <div className="mt-2 flex h-[2.15625rem] items-center" data-skeleton="title">
            <SkeletonBlock className="h-7 w-52 rounded-lg" />
          </div>
        </div>
        {/* The bell is phone only, like HomeBell (lg:hidden). */}
        <div className="-mr-1 grid h-11 w-11 shrink-0 place-items-center lg:hidden" data-skeleton="bell">
          <SkeletonBlock className="h-5 w-5 rounded-full" />
        </div>
      </div>
      <div className="mt-6" data-skeleton="one-thing">
        <SkeletonBlock className="aspect-[1.618/1] w-full rounded-[20px] lg:aspect-auto lg:h-[260px]" />
      </div>
    </div>
  );
}

/**
 * The UrgAns box a phone's Home pins above the bottom bar (HomeAskBar). It is
 * portalled to <body> for the same reason the real one is: the page carries a
 * transform, which would pin a fixed box to the page instead of the screen.
 */
function PinnedAskBoxPlaceholder() {
  const inBrowser = useInBrowser();
  if (!CHAPPI_ENABLED || !inBrowser) return null;
  return createPortal(
    <div aria-hidden="true" className="home-dock pointer-events-none fixed inset-x-3 z-40 lg:hidden">
      <div className="flex h-[3.5rem] items-center gap-1 rounded-full border border-stroke-control bg-bg-surface p-1.5">
        <SkeletonBlock className="h-10 w-10 shrink-0 rounded-full" />
        <div className="flex-1" />
        <SkeletonBlock className="h-10 w-10 shrink-0 rounded-full" />
      </div>
    </div>,
    document.body
  );
}

/**
 * Home's own loading shape, in the order the page reads. Used by
 * app/(workspace)/home/loading.tsx and by HomePageClient while Home's data (and
 * its dismissed next moves) load. Keep in step with HomeFour (ReleaseHome),
 * HomeGreeting, OneThing, HomeRow and HomePageClient's desktop column.
 *
 * One column at every width, switched by CSS rather than by reading the
 * viewport, so the server's markup is right with nothing to correct after load:
 *  - below lg, with a placeholder for the UrgAns box that is pinned above the
 *    bottom bar (only drawn in the browser, since it is portalled);
 *  - at lg and up, centred at Home's desktop width, with no chat beside it
 *    (2026-10-27: Home on a computer no longer shows the UrgAns chat).
 */
export function HomeSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="home-scene-container lg:mx-auto lg:w-full lg:max-w-[920px]">
        <HomeColumnBlocks />
      </div>
      <PinnedAskBoxPlaceholder />
    </div>
  );
}
