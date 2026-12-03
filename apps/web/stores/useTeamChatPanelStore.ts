import { create } from 'zustand';
import type { TeamChatRoom } from '@/lib/team-chat';
import { useChappiStore } from '@/stores/useChappiStore';

// The team chat opened from inside a rollout, a project or an artist page
// (2026-12-03, #1504, mock docs/mocks/team-chat-everywhere). One at a time. On
// a phone it covers the screen; on a computer it sits on the right and the
// page makes room for it (SwipeFrame), so the plan stays in view.
export type OpenTeamChat = TeamChatRoom & { title: string };

type TeamChatPanelState = {
  room: OpenTeamChat | null;
  /** Bumped when a chat closes, so the buttons read their counts again. */
  closedAt: number;
  open: (room: OpenTeamChat) => void;
  close: () => void;
};

export const useTeamChatPanelStore = create<TeamChatPanelState>((set, get) => ({
  room: null,
  closedAt: 0,
  open: (room) => {
    // The AI drawer and the team chat share the right side of a computer screen.
    useChappiStore.getState().setRailOpen(false);
    set({ room });
  },
  close: () => {
    if (!get().room) return;
    set({ room: null, closedAt: Date.now() });
  },
}));
