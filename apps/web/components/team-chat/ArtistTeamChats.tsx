'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, MessageCircle, X } from '@/components/icons';
import { DialogPanel } from '@/components/shared/DialogPanel';
import { RolloutCreateFlow } from '@/components/releases/RolloutCreateFlow';
import { lockBodyScroll } from '@/lib/body-scroll-lock';
import { getInitials } from '@/lib/tasks';
import { isTeamChatOn, orderTeamChatRooms, teamChatRoomKey, type TeamChatRoom, type TeamChatRoomSummary } from '@/lib/team-chat';
import { useTeamChatPanelStore } from '@/stores/useTeamChatPanelStore';
import { useTeamChatSummaries } from './useTeamChatSummaries';

export type ArtistChatRoom = TeamChatRoom & {
  title: string;
  /** Where the work is: Rollout, In the making, Out now. */
  label: string;
};

function ChatRows({
  rooms,
  summaries,
  loaded,
  onPick,
  onNew,
}: {
  rooms: ArtistChatRoom[];
  summaries: Record<string, TeamChatRoomSummary>;
  loaded: boolean;
  onPick: (room: ArtistChatRoom) => void;
  /** Start a rollout: the one next step when there is nothing to chat in yet. */
  onNew: () => void;
}) {
  if (!rooms.length) {
    return (
      <div className="px-1 py-4">
        <p className="text-sm text-content-secondary">No rollouts or projects yet. Each one gets a team chat.</p>
        <button
          type="button"
          onClick={onNew}
          className="motion-focus motion-press mt-3 inline-flex min-h-11 items-center rounded-full border border-stroke-strong px-4 text-sm font-semibold text-content-primary hover:bg-bg-hover"
        >
          New rollout
        </button>
      </div>
    );
  }
  return (
    <ul className="flex flex-col">
      {orderTeamChatRooms(rooms, summaries).map((room) => {
        const summary = summaries[teamChatRoomKey(room)];
        const unread = summary?.unread ?? 0;
        return (
          <li key={teamChatRoomKey(room)} className="border-t border-stroke-default first:border-0">
            <button
              type="button"
              onClick={() => onPick(room)}
              className="motion-focus flex min-h-[60px] w-full items-center gap-3 rounded-lg px-1 py-2 text-left hover:bg-bg-hover"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-bg-hover text-[12px] font-semibold text-content-secondary" aria-hidden="true">
                {getInitials(room.title).slice(0, 2)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2">
                  <span className="truncate text-[15px] font-medium text-content-primary">{room.title}</span>
                  <span className="shrink-0 text-[12px] text-content-tertiary">{room.label}</span>
                </span>
                <span className="block truncate text-[13px] text-content-secondary">
                  {summary?.last?.text ?? (loaded ? 'No messages yet' : ' ')}
                </span>
              </span>
              {unread ? (
                <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-brand px-1.5 font-mono text-[11px] text-content-inverse">
                  <span className="sr-only">New messages: </span>
                  {unread > 99 ? '99+' : unread}
                </span>
              ) : null}
              <ChevronRight className="size-4 shrink-0 text-content-tertiary" aria-hidden="true" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The artist page's Team chat button (2026-12-03, #1504, mock screens 5 and
 * 8). An artist has no chat of their own: the button lists the chats of the
 * artist's rollouts and projects, with what was said last and new counts, and
 * a pick opens that chat in the panel. Phone: a sheet from the bottom.
 * Computer: a list under the button.
 */
export function ArtistTeamChats({ artistName, rooms }: { artistName: string; rooms: ArtistChatRoom[] }) {
  const [open, setOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const openChat = useTeamChatPanelStore((state) => state.open);
  const plain = useMemo(() => rooms.map(({ kind, id }) => ({ kind, id })), [rooms]);
  const { summaries, loaded, clear } = useTeamChatSummaries(plain);
  const popoverRef = useRef<HTMLDivElement>(null);
  const total = rooms.reduce((sum, room) => sum + (summaries[teamChatRoomKey(room)]?.unread ?? 0), 0);
  const heading = `${artistName}’s team chats`;

  // The computer's list closes on a click outside it.
  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!popoverRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const sheetOpen = open && typeof window !== 'undefined' && !window.matchMedia('(min-width: 1024px)').matches;
  useEffect(() => (sheetOpen ? lockBodyScroll() : undefined), [sheetOpen]);

  if (!isTeamChatOn()) return null;

  const pick = (room: ArtistChatRoom) => {
    setOpen(false);
    clear(room);
    openChat({ kind: room.kind, id: room.id, title: room.title });
  };
  const startRollout = () => {
    setOpen(false);
    setCreateOpen(true);
  };
  const badge = total > 99 ? '99+' : String(total);
  const label = `Team chats${total ? `, ${total} new` : ''}`;

  return (
    <div className="relative shrink-0 self-start" ref={popoverRef}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={label}
        aria-expanded={open}
        className="motion-focus motion-press relative grid h-11 w-11 place-items-center rounded-full text-content-primary hover:bg-bg-hover lg:hidden"
      >
        <MessageCircle className="h-5 w-5" aria-hidden="true" />
        {total ? (
          <span className="absolute right-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand px-1 font-mono text-[10.5px] font-medium text-content-inverse ring-2 ring-bg-base">
            {badge}
          </span>
        ) : null}
      </button>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={label}
        aria-expanded={open}
        className={`motion-focus motion-press hidden h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors lg:inline-flex ${
          open ? 'border-brand bg-brand/10 text-brand' : 'border-stroke-strong text-content-primary hover:bg-bg-hover'
        }`}
      >
        <MessageCircle className="h-4 w-4" aria-hidden="true" />
        Team chat
        {total ? (
          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1.5 font-mono text-[11px] text-content-inverse">{badge}</span>
        ) : null}
      </button>

      {open && !sheetOpen ? (
        <div
          role="dialog"
          aria-label={heading}
          className="absolute right-0 top-full z-40 mt-2 hidden w-[360px] rounded-xl border border-stroke-default bg-bg-surface p-3 shadow-lg lg:block"
        >
          <p className="px-1 pb-1 text-[13px] font-semibold text-content-secondary">{heading}</p>
          <ChatRows rooms={rooms} summaries={summaries} loaded={loaded} onPick={pick} onNew={startRollout} />
        </div>
      ) : null}

      {sheetOpen && typeof document !== 'undefined'
        ? createPortal(
            <div className="fixed inset-0 z-[150] flex flex-col justify-end bg-black/40" role="presentation">
              <button type="button" aria-hidden="true" tabIndex={-1} className="absolute inset-0" onClick={() => setOpen(false)} />
              <DialogPanel
                label={heading}
                onClose={() => setOpen(false)}
                className="relative max-h-[80dvh] w-full overflow-y-auto rounded-t-3xl border border-stroke-default bg-bg-surface px-4 pb-[max(24px,env(safe-area-inset-bottom))] pt-2"
              >
                <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-content-tertiary/40" aria-hidden="true" />
                <div className="flex items-center justify-between pb-1">
                  <h2 className="text-[17px] font-semibold text-content-primary">{heading}</h2>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close"
                    className="motion-focus -mr-2 grid h-11 w-11 place-items-center rounded-full text-content-secondary hover:bg-bg-hover"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
                <ChatRows rooms={rooms} summaries={summaries} loaded={loaded} onPick={pick} onNew={startRollout} />
              </DialogPanel>
            </div>,
            document.body
          )
        : null}
      <RolloutCreateFlow open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}
