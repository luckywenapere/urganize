'use client';

import { Suspense, useEffect, useRef, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { lazyScreen, ScreenWaiting } from '@/components/app/lazyScreen';
import { Sidebar } from '@/components/shell/Sidebar';
import { PageBar } from '@/components/shell/PageBar';
import { MainMorph } from '@/components/motion/MainMorph';
import { KeyboardShortcuts } from '@/components/shell/KeyboardShortcuts';
import { TeamReadOnlyStrip } from '@/components/app/TeamReadOnlyStrip';
import { TeamTrialStrip } from '@/components/app/TeamTrialStrip';
import { RenewalStrip } from '@/components/app/RenewalStrip';
import { UrgansUsageStrip } from '@/components/app/UrgansUsageStrip';
import { PolicyUpdateStrip } from '@/components/app/PolicyUpdateStrip';
import { OfflineBanner } from '@/components/app/OfflineBanner';
import { ErrorBoundary } from '@/components/app/ErrorBoundary';
import { WorkspacePageErrorBoundary } from '@/components/app/WorkspacePageErrorBoundary';
import { RootShellSkeleton } from '@/components/loading/RootShellSkeleton';
import { HomeAskBar } from '@/components/home/HomeAskBar';
import { reportBoundaryError } from '@/lib/report-boundary-error';
import {
  SESSIONS_HREF,
  chatBoxOpensAssistant,
  chatBoxPlaceholder,
  swipeAreaForPath,
  swipeTabForPath,
  swipeTabsFor,
  type PhoneTabs,
  type SwipeTabKey,
} from '@/lib/swipe-nav';
import { nextHomeMemory, type TabMemoryPlace } from '@/lib/tab-memory';
import { useTabMemoryStore } from '@/stores/useTabMemoryStore';
import { useSettingsPageStore } from '@/stores/useSettingsPageStore';
import { RECORD_CAPTURE_PLACEHOLDER, recordIdFromPath } from '@/lib/chappi/record-scope';
import { useSwipeNavStore } from '@/stores/useSwipeNavStore';
import { useNeedsYouStore } from '@/stores/useNeedsYouStore';
import { useChappiStore } from '@/stores/useChappiStore';
import { showProjectSession, showRolloutSession } from '@/stores/useChappiHistoryStore';
import { isTeamChatOn } from '@/lib/team-chat';
import { ROLLOUT_BOX_PLACEHOLDER } from '@/lib/chappi/dock-caption';
import { useProjectChatStore } from '@/stores/useProjectChatStore';
import { useSessionsViewStore, whenSessionReady } from '@/stores/useSessionsViewStore';
import { useReleaseStore } from '@/stores/useReleaseStore';
import { displayReleaseTitle } from '@/types/releases';
import { SwipeTopBar } from './SwipeTopBar';
import { SwipePager } from './SwipePager';
import { showMain } from './main-thread';
import { BackPill } from './BackPill';
import { HomeTabPane } from './HomeTabPane';

const TeamChatPanel = dynamic(() => import('@/components/team-chat/TeamChatPanel').then((m) => m.TeamChatPanel));
const CommandBar = dynamic(() => import('@/components/shell/CommandBar').then((m) => m.CommandBar), { loading: () => null });
const FloatingUrgAns = dynamic(() => import('@/components/shell/FloatingUrgAns').then((m) => m.FloatingUrgAns), { loading: () => null });
// Only the Home tab comes with the frame. The other tabs are their own
// downloads, asked for when the pager mounts them (at once for the tab the
// address opens, once Home is up and the phone is idle for the rest), so Home
// does not wait for screens nobody is looking at (#1786). lazyScreen, not
// next/dynamic: a tab that fails to download in the background must not take
// Home down with it.
const ArtistsPageClient = lazyScreen<{ swipe?: boolean; active?: boolean }>(() => import('@/app/(workspace)/artistes/ArtistsPageClient').then((m) => m.default), ScreenWaiting);
const TeamPageClient = lazyScreen(() => import('@/app/(workspace)/team/TeamPageClient').then((m) => m.default), ScreenWaiting);
const TeamTabCards = lazyScreen(() => import('./TeamTabCards').then((m) => m.TeamTabCards), () => null);
const UrgAnsPane = lazyScreen(() => import('./UrgAnsPane').then((m) => m.UrgAnsPane), ScreenWaiting);
const SessionsPane = lazyScreen(() => import('./SessionsPane').then((m) => m.SessionsPane), ScreenWaiting);
const SettingsPane = lazyScreen(() => import('./SettingsPane').then((m) => m.SettingsPane), ScreenWaiting);
const CHAPPI_ENABLED = process.env.NEXT_PUBLIC_FEATURE_CHAPPI === 'true';

/**
 * The workspace chrome when the swipe navigation is on (URG-380). Replaces the
 * top bar, the phone's tab row and bottom bar, and the More sheet:
 *
 *  - On Home and Assistant (Team moved to the account page Nov 1, 2026): the top tabs over the pager, one app-height
 *    column pinned to the visible viewport, each page scrolling on its own, and
 *    ONE "Message UrgAns…" box pinned at the bottom across all three tabs: the
 *    same instance, shape, size and place whichever tab is up, so a swipe
 *    never makes it jump (the UrgAns tab's conversation draws no box of its
 *    own; its rollout scope sits in its top row). The pager draws the three pages itself,
 *    so `children` (the route's page) is not drawn on these routes.
 *  - Anywhere else (a rollout, settings, relationships…): the same top bar over
 *    the page as it was, with the desktop side menu where the page has one.
 *
 * The old chrome (WorkspaceFrame) is untouched and still what everyone else gets.
 */
export function SwipeFrame({
  children,
  userName,
  showHelp,
}: {
  children: ReactNode;
  userName: string;
  showHelp: boolean;
}) {
  const pathname = usePathname();
  // /home is the Artists tab; /home?release=<id> is a rollout, a
  // pushed page drawn over it (Oct 30, 2026: the artist list moved to /home).
  const searchParams = useSearchParams();
  // Two tabs, or Home · Artists · Team for an account that asked (#1621).
  const layout = useSwipeNavStore((state) => state.phoneTabs);
  const tab = swipeTabForPath(pathname, searchParams, layout);
  const onTab = tab !== null;
  // The tab you were on, so closing the assistant goes back there (#1621).
  useEffect(() => {
    if (tab && swipeTabsFor(layout).some((entry) => entry.key === tab)) useSwipeNavStore.getState().setLastTab(tab);
  }, [tab, layout]);
  const loadNeedsYou = useNeedsYouStore((state) => state.load);
  const sessionOpen = useSessionsViewStore((state) => state.releaseId !== null);
  const settingOpen = useSettingsPageStore((state) => state.target !== null);
  // Home leads with its own box when it draws one (#1339; the box says so
  // itself, see HomeChatCard), so the pinned box steps aside on that tab.
  const homeAsksFirst = useSwipeNavStore((state) => state.homeAsk);

  // Home remembers the rollout or artist page you left it on (lib/tab-memory.ts).
  const searchString = searchParams.toString();
  const lastPlace = useRef<TabMemoryPlace | null>(null);
  useEffect(() => {
    const place: TabMemoryPlace = {
      path: `${pathname}${searchString ? `?${searchString}` : ''}`,
      onTab,
      area: swipeAreaForPath(pathname, searchString, layout),
    };
    const store = useTabMemoryStore.getState();
    store.setHomePath(nextHomeMemory(store.homePath, lastPlace.current, place));
    lastPlace.current = place;
  }, [pathname, searchString, onTab, layout]);

  useEffect(() => {
    void loadNeedsYou();
    const onFocus = () => void loadNeedsYou();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [loadNeedsYou]);

  // Tells globals.css which chrome is up (no bottom bar to clear, the dock's place).
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.swipeNav = onTab ? 'tab' : 'page';
    return () => {
      delete root.dataset.swipeNav;
    };
  }, [onTab]);

  const banners = (
    <>
      <OfflineBanner />
      <TeamTrialStrip />
      <RenewalStrip />
      <TeamReadOnlyStrip />
      <UrgansUsageStrip />
            <PolicyUpdateStrip />
    </>
  );

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[300] focus:rounded-full focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-content-inverse"
      >
        Skip to content
      </a>
      {onTab ? (
        <div className="swipe-frame flex flex-col bg-bg-base">
          {banners}
          {/* Inside one setting the page is full screen: no tabs above it
              (founder, Nov 2, 2026, with the reference). */}
          {tab === 'settings' && settingOpen ? null : <SwipeTopBar showHelp={showHelp} pagerActive />}
          <main id="main-content" tabIndex={-1} className="flex min-h-0 flex-1 flex-col focus:outline-none">
            <WorkspacePageErrorBoundary>
              <SwipePager
                key={layout}
                layout={layout}
                panes={{
                  ...(layout === 'three'
                    ? {
                        home: <HomeTabPane active={tab === 'home'} />,
                        team: (
                          <div className="swipe-page mx-auto w-full max-w-[40rem] px-5">
                            <TeamPageClient />
                            <TeamTabCards />
                          </div>
                        ),
                      }
                    : {}),
                  artists: (
                    <div className="swipe-page mx-auto w-full max-w-[40rem] px-5">
                      <ArtistsPageClient swipe active={tab === 'artists'} />
                    </div>
                  ),
                  urgans: CHAPPI_ENABLED ? <UrgAnsPane active={tab === 'urgans'} /> : null,
                  sessions: CHAPPI_ENABLED ? <SessionsPane active={tab === 'sessions'} /> : null,
                  settings: <SettingsPane showHelp={showHelp} />,
                }}
              />
            </WorkspacePageErrorBoundary>
          </main>
          <BackPill active={tab === 'sessions'} />
          {/* The Sessions list has nowhere to send a message: a session is opened first. */}
          {CHAPPI_ENABLED &&
          tab !== 'settings' &&
          !(tab === 'sessions' && !sessionOpen) &&
          // An open rollout's team chat (#1483) has its own box.
          !(tab === 'sessions' && sessionOpen && isTeamChatOn()) &&
          !(tab === 'artists' && homeAsksFirst) ? (
            <SwipeComposer
              onUrgAns={tab === 'urgans' || tab === 'sessions'}
              sessionOpen={tab === 'sessions'}
              tab={tab ?? 'home'}
              layout={layout}
            />
          ) : null}
        </div>
      ) : (
        <div className="app-layout">
          <div className="mx-auto flex min-h-dvh w-full max-w-[1440px] flex-col">
            {banners}
            <SwipeTopBar showHelp={showHelp} pagerActive={false} />
            <div className="flex min-w-0 flex-1">
              <Sidebar userName={userName} showHelp={showHelp} account={false} />
              <main
                id="main-content"
                tabIndex={-1}
                className="swipe-page-main min-w-0 flex-1 px-4 pb-10 focus:outline-none sm:px-5 lg:px-8"
              >
                <PageBar />
                <WorkspacePageErrorBoundary>
                  <Suspense fallback={<RootShellSkeleton />}>
                    <MainMorph>{children}</MainMorph>
                  </Suspense>
                </WorkspacePageErrorBoundary>
              </main>
            </div>
          </div>
        </div>
      )}
      {!onTab && CHAPPI_ENABLED ? (
        <Suspense fallback={null}>
          <PageComposer />
        </Suspense>
      ) : null}
      {!onTab && showHelp && CHAPPI_ENABLED ? (
        <ErrorBoundary name="urgans-launcher" onError={reportBoundaryError}>
          <FloatingUrgAns />
        </ErrorBoundary>
      ) : null}
      {isTeamChatOn() ? (
        <Suspense fallback={null}>
          <TeamChatPanel />
        </Suspense>
      ) : null}
      <ErrorBoundary name="command-bar" onError={reportBoundaryError}>
        <CommandBar />
      </ErrorBoundary>
      <ErrorBoundary name="keyboard-shortcuts" onError={reportBoundaryError}>
        <KeyboardShortcuts />
      </ErrorBoundary>
    </>
  );
}

/**
 * The one "Message UrgAns…" box, shared by Home and Assistant (URG-380).
 * On UrgAns it hands the text to the conversation on screen. On Artists and
 * Team it always posts to Main: Main is put on screen first, then the
 * message is handed over and the pager glides to UrgAns, where the
 * conversation sends it.
 */
function SwipeComposer({
  onUrgAns,
  sessionOpen = false,
  tab,
  layout,
}: {
  onUrgAns: boolean;
  sessionOpen?: boolean;
  tab: SwipeTabKey;
  layout: PhoneTabs;
}) {
  const replyInFlight = useChappiStore((state) => state.replyInFlight);
  // Three tabs (#1621): the box is the only way to the assistant, so tapping
  // it on a tab opens the assistant, and a dot on it says something needs you.
  const opensAssistant = chatBoxOpensAssistant(tab, layout);
  const needsYou = useNeedsYouStore((state) => state.items.some((item) => !item.read));
  const sessionTitle = useReleaseStore((state) => {
    const id = useSessionsViewStore.getState().releaseId;
    return id ? state.releases.find((release) => release.id === id)?.title ?? null : null;
  });
  return (
    <HomeAskBar
      variant="swipe"
      placeholder={
        sessionOpen && sessionTitle
          ? `Message Chappi about ${displayReleaseTitle(sessionTitle)}...`
          : chatBoxPlaceholder(tab, layout) ?? undefined
      }
      alert={opensAssistant && needsYou}
      onFocus={
        opensAssistant
          ? () => {
              // Opening Main can replace the box's text, so it is held and put back.
              const held = useChappiStore.getState();
              const text = held.input;
              const files = held.pendingAttachments;
              void showMain().then(() => {
                const store = useChappiStore.getState();
                store.setInput(text);
                store.setPendingAttachments(files);
              });
              // A fade, not the sideways slide: the keyboard is coming up at the
              // same time, and from Home the slide ran past Artists and Team.
              useSwipeNavStore.getState().go?.('urgans', { fade: true });
            }
          : undefined
      }
      replying={onUrgAns && replyInFlight}
      onSend={() => {
        if (onUrgAns) {
          // On a session tab the rollout's chat may still be loading: wait for
          // it, so the message lands in that session (Codex review on #1022).
          const openId = sessionOpen ? useSessionsViewStore.getState().releaseId : null;
          if (openId) {
            void whenSessionReady(openId).then(() => useChappiStore.getState().setSendInputOnOpen(true));
            return;
          }
          // The conversation is already on screen: it sends the box's text
          // (and any files, held in pendingAttachments) as soon as it is free.
          useChappiStore.getState().setSendInputOnOpen(true);
          return;
        }
        // Opening Main can replace the transcript (and the box's text with it),
        // so the message is held here and handed back once Main is on screen.
        const held = useChappiStore.getState();
        const text = held.input;
        const files = held.pendingAttachments;
        void showMain().then(() => {
          const store = useChappiStore.getState();
          store.setInput(text);
          store.setPendingAttachments(files);
          store.setScopedRecordId(null);
          store.setSendInputOnOpen(true);
        });
        useSwipeNavStore.getState().go?.('urgans');
      }}
    />
  );
}

/**
 * The same "Message UrgAns…" box on every other phone screen (Oct 24, 2026,
 * founder call: "UrgAns should be available at the bottom of mobile for all
 * screens"). Phone only; desktops keep FloatingUrgAns. Send posts to Main like
 * Home does, scoped to the rollout on screen when there is one, then opens the
 * UrgAns tab, where the conversation sends it.
 */
function PageComposer() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const releaseId = searchParams.get('release');
  // On a record page the box files into that record (next record v2): the id
  // travels with the message to the UrgAns tab.
  const recordId = recordIdFromPath(usePathname());
  return (
    <HomeAskBar
      variant="page"
      // On a rollout or project the box is your private AI; the team chat is the
      // top bar's button (#1504), so the box says the team does not see it.
      placeholder={recordId ? RECORD_CAPTURE_PLACEHOLDER : releaseId && isTeamChatOn() ? ROLLOUT_BOX_PLACEHOLDER : undefined}
      onSend={() => {
        const held = useChappiStore.getState();
        const text = held.input;
        const files = held.pendingAttachments;
        // A rollout page talks to that rollout's own session (Nov 2, 2026):
        // the message is handed to it, the Sessions tab opens on it, and a
        // brief pill offers the way straight back to this page.
        // With team chats on (#1483), the page's box is your private AI chat:
        // it falls through to Main below, scoped to the rollout. The rollout's
        // chat is the team's, opened from the Rollouts tab.
        if (releaseId && !recordId && !isTeamChatOn()) {
          const rollout = useReleaseStore.getState().releases.find((release) => release.id === releaseId);
          const returnTo = `${window.location.pathname}${window.location.search}`;
          void showRolloutSession(releaseId).then(() => {
            const store = useChappiStore.getState();
            store.setInput(text);
            store.setPendingAttachments(files);
            store.setScopedRecordId(null);
            store.setScopedReleaseId(releaseId);
            store.setSendInputOnOpen(true);
            const view = useSessionsViewStore.getState();
            view.setPinnedScope(true);
            view.open(releaseId);
            view.setBackTo({ href: returnTo, label: rollout ? displayReleaseTitle(rollout.title) : 'the drop' });
            router.push(SESSIONS_HREF);
          });
          return;
        }
        // A project page keeps the conversation on the page (2026-11-04,
        // #1074, mock screen 6): the message goes to the project's own chat in
        // a sheet over the page (ProjectChatSheet), not to the AI tab.
        if (recordId) {
          // With team chats on (#1483), your private AI chat is Main, scoped
          // to the project; the sheet's team mode is the project's shared chat.
          void (isTeamChatOn() ? showMain() : showProjectSession(recordId)).then(() => {
            const store = useChappiStore.getState();
            store.setInput(text);
            store.setPendingAttachments(files);
            store.setScopedReleaseId(null);
            store.setScopedRecordId(recordId);
            store.setSendInputOnOpen(true);
            useProjectChatStore.getState().open(recordId, 'ai');
          });
          return;
        }
        if (releaseId) held.setScopedReleaseId(releaseId);
        void showMain().then(() => {
          const store = useChappiStore.getState();
          store.setInput(text);
          store.setPendingAttachments(files);
          store.setScopedRecordId(recordId);
          store.setSendInputOnOpen(true);
          router.push('/chappi');
        });
      }}
    />
  );
}
