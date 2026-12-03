'use client';

import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ChevronLeft, X } from '@/components/icons';
import { ErrorBoundary } from '@/components/app/ErrorBoundary';
import { DialogPanel } from '@/components/shared/DialogPanel';
import { useIsDesktopViewport } from '@/components/workspace/useIsDesktopViewport';
import { lockBodyScroll } from '@/lib/body-scroll-lock';
import { reportBoundaryError } from '@/lib/report-boundary-error';
import { displayReleaseTitle } from '@/types/releases';
import { getInitials } from '@/lib/tasks';
import { isTeamChatOn, teamChatRoomKey } from '@/lib/team-chat';
import type { ChatPerson } from '@/lib/chat-mentions';
import { useChappiStore } from '@/stores/useChappiStore';
import { useReleaseStore } from '@/stores/useReleaseStore';
import { useTeamChatPanelStore, type OpenTeamChat } from '@/stores/useTeamChatPanelStore';
import { TeamChat } from './TeamChat';

const STACK_TONES = [
  'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  'bg-rose-500/15 text-rose-700 dark:text-rose-300',
];

/** Up to three faces of the people in the chat, then +N. */
function PeopleStack({ people }: { people: ChatPerson[] }) {
  if (!people.length) return null;
  const shown = people.slice(0, 3);
  const more = people.length - shown.length;
  return (
    <span className="flex shrink-0 items-center" aria-hidden="true">
      {shown.map((person, index) => (
        <span
          key={person.userId}
          className={`grid size-6 place-items-center rounded-full text-[10px] font-semibold ring-2 ring-bg-base ${index ? '-ml-2' : ''} ${STACK_TONES[index % STACK_TONES.length]}`}
        >
          {getInitials(person.name).slice(0, 2)}
        </span>
      ))}
      {more > 0 ? (
        <span className="-ml-2 grid size-6 place-items-center rounded-full bg-bg-hover text-[10px] font-semibold text-content-secondary ring-2 ring-bg-base">
          +{more}
        </span>
      ) : null}
    </span>
  );
}

function PanelHeader({ room, people, desktop, onClose }: { room: OpenTeamChat; people: ChatPerson[]; desktop: boolean; onClose: () => void }) {
  const count = people.length;
  const sub = `Team chat${count ? ` · ${count} ${count === 1 ? 'person' : 'people'}` : ''}`;
  return (
    <div className="flex shrink-0 items-center gap-2 border-b border-stroke-default pb-2">
      {desktop ? null : (
        <button
          type="button"
          onClick={onClose}
          aria-label={`Back to ${room.title}`}
          className="motion-focus motion-press -ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-content-primary hover:bg-bg-hover"
        >
          <ChevronLeft className="h-6 w-6" aria-hidden="true" />
        </button>
      )}
      <div className="min-w-0 flex-1">
        <div className="truncate text-[16px] font-semibold text-content-primary">{desktop ? 'Team chat' : room.title}</div>
        <div className="truncate text-[12.5px] text-content-secondary">{desktop ? `${room.title}${count ? ` · ${count} ${count === 1 ? 'person' : 'people'}` : ''}` : sub}</div>
      </div>
      <PeopleStack people={people} />
      {desktop ? (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close team chat"
          className="motion-focus motion-press -mr-1 grid h-9 w-9 shrink-0 place-items-center rounded-md text-content-secondary hover:bg-bg-hover hover:text-content-primary"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

/**
 * Where a team chat opens from inside a page (2026-12-03, #1504, mock
 * docs/mocks/team-chat-everywhere). Mounted once by SwipeFrame.
 *
 * Phone: the whole screen, a dialog, and Back returns to the page. Computer: a
 * card on the right, not a dialog, so the plan beside it stays usable; the page
 * makes room for it (SwipeFrame's team-chat-push).
 *
 * It closes when you leave the page it was opened on, and when the AI drawer
 * opens (they share the right side). `?chat=1` on a rollout opens that
 * rollout's chat, which is where a tag's push and email now lead.
 */
export function TeamChatPanel() {
  const room = useTeamChatPanelStore((state) => state.room);
  const open = useTeamChatPanelStore((state) => state.open);
  const close = useTeamChatPanelStore((state) => state.close);
  const railOpen = useChappiStore((state) => state.railOpen);
  const desktop = useIsDesktopViewport();
  const pathname = usePathname() ?? '';
  const searchParams = useSearchParams();
  const router = useRouter();
  const releaseParam = searchParams?.get('release') ?? null;
  const chatParam = searchParams?.get('chat') ?? null;
  const releaseTitle = useReleaseStore((state) =>
    releaseParam ? state.releases.find((release) => release.id === releaseParam)?.title ?? null : null
  );

  // A rollout link with ?chat=1 opens its chat, once, and drops the param.
  useEffect(() => {
    if (!isTeamChatOn() || pathname !== '/dashboard' || !releaseParam || chatParam !== '1') return;
    open({ kind: 'rollout', id: releaseParam, title: releaseTitle ? displayReleaseTitle(releaseTitle) : 'Rollout' });
    const next = new URLSearchParams(searchParams?.toString() ?? '');
    next.delete('chat');
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  }, [pathname, releaseParam, chatParam, releaseTitle, open, router, searchParams]);

  // Leaving the page (or the rollout) it was opened on closes it.
  const place = `${pathname}|${releaseParam ?? ''}`;
  const openedAt = useRef<string | null>(null);
  const roomKey = room ? teamChatRoomKey(room) : null;
  useEffect(() => {
    if (!roomKey) {
      openedAt.current = null;
      return;
    }
    if (openedAt.current === null) {
      openedAt.current = place;
      return;
    }
    if (openedAt.current !== place) close();
  }, [roomKey, place, close]);

  useEffect(() => {
    if (railOpen) close();
  }, [railOpen, close]);

  // Body scroll lock on a phone only: on a computer the page stays usable.
  useEffect(() => (room && !desktop ? lockBodyScroll() : undefined), [room, desktop]);

  if (!room || !isTeamChatOn() || typeof document === 'undefined') return null;

  const chat = (
    <ErrorBoundary name="team-chat-panel" onError={reportBoundaryError}>
      <TeamChat
        key={roomKey}
        room={room}
        title={room.title}
        renderHeader={(people) => <PanelHeader room={room} people={people} desktop={desktop} onClose={close} />}
      />
    </ErrorBoundary>
  );

  if (desktop) {
    return createPortal(
      <section
        aria-label={`Team chat for ${room.title}`}
        data-team-chat-panel
        className="fixed bottom-6 right-6 top-[88px] z-[60] flex w-[min(420px,calc(100vw-3rem))] flex-col overflow-hidden rounded-2xl border border-stroke-default bg-bg-surface px-4 pt-3 shadow-lg app-glass"
      >
        {chat}
      </section>,
      document.body
    );
  }

  return createPortal(
    <div className="fixed inset-0 z-[160] flex flex-col bg-bg-base" role="presentation">
      <DialogPanel
        label={`Team chat for ${room.title}`}
        onClose={close}
        className="swipe-urgans relative flex h-full w-full flex-col px-4 pb-[env(safe-area-inset-bottom)] pt-[max(8px,env(safe-area-inset-top))]"
      >
        {chat}
      </DialogPanel>
    </div>,
    document.body
  );
}
