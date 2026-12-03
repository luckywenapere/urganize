'use client';

import { MessageCircle } from '@/components/icons';
import { isTeamChatOn, teamChatRoomKey, type TeamChatRoom } from '@/lib/team-chat';
import { useTeamChatPanelStore } from '@/stores/useTeamChatPanelStore';
import { useTeamChatSummaries } from './useTeamChatSummaries';

/**
 * The one Team chat button (2026-12-03, #1504, mock team-chat-everywhere): the
 * same in the top bar of every rollout and project. `icon` is the phone's
 * round button with a count; `pill` is the computer's, with the words. Both
 * open the chat in the panel (TeamChatPanel).
 */
export function TeamChatButton({
  room,
  title,
  variant,
  className = '',
}: {
  room: TeamChatRoom;
  title: string;
  variant: 'icon' | 'pill';
  className?: string;
}) {
  const open = useTeamChatPanelStore((state) => state.open);
  const openKey = useTeamChatPanelStore((state) => (state.room ? teamChatRoomKey(state.room) : null));
  const { summaries, clear } = useTeamChatSummaries([room]);
  if (!isTeamChatOn()) return null;
  const key = teamChatRoomKey(room);
  const active = openKey === key;
  // While it is open you are reading it, so there is nothing new to count.
  const count = active ? 0 : summaries[key]?.unread ?? 0;
  const label = `Team chat${count ? `, ${count} new` : ''}`;
  const onClick = () => {
    if (active) {
      useTeamChatPanelStore.getState().close();
      return;
    }
    clear(room);
    open({ ...room, title });
  };
  const badge = count > 99 ? '99+' : String(count);

  if (variant === 'icon') {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        className={`motion-focus motion-press relative grid h-11 w-11 shrink-0 touch-manipulation place-items-center rounded-full text-content-primary transition-colors hover:bg-bg-hover ${className}`}
      >
        <MessageCircle className="h-5 w-5" aria-hidden="true" />
        {count ? (
          <span className="absolute right-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand px-1 font-mono text-[10.5px] font-medium text-content-inverse ring-2 ring-bg-base">
            {badge}
          </span>
        ) : null}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className={`motion-focus motion-press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors ${
        active ? 'border-brand bg-brand/10 text-brand' : 'border-stroke-strong text-content-primary hover:bg-bg-hover'
      } ${className}`}
    >
      <MessageCircle className="h-4 w-4" aria-hidden="true" />
      Team chat
      {count ? (
        <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1.5 font-mono text-[11px] text-content-inverse">{badge}</span>
      ) : null}
    </button>
  );
}
