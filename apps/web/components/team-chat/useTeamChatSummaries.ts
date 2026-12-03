'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { isTeamChatOn, teamChatRoomKey, type TeamChatRoom, type TeamChatRoomSummary } from '@/lib/team-chat';
import { useTeamChatPanelStore } from '@/stores/useTeamChatPanelStore';

/**
 * New counts and the last thing said for some team chats (#1504): the Team
 * chat buttons and the artist page's list. Read on arrival, when the screen
 * comes back into view, and when a team chat closes. Keys are
 * teamChatRoomKey(room). No answer is the safe answer: no counts.
 */
export function useTeamChatSummaries(rooms: TeamChatRoom[]): {
  summaries: Record<string, TeamChatRoomSummary>;
  loaded: boolean;
  clear: (room: TeamChatRoom) => void;
} {
  const [summaries, setSummaries] = useState<Record<string, TeamChatRoomSummary>>({});
  const [loaded, setLoaded] = useState(false);
  const closedAt = useTeamChatPanelStore((state) => state.closedAt);
  const key = rooms.map(teamChatRoomKey).sort().join(',');

  const load = useCallback(async () => {
    if (!isTeamChatOn() || !key) return;
    const parts = key.split(',').map((entry) => entry.split(':') as [string, string]);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return;
      const response = await fetch('/api/team-chat/unread', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          releaseIds: parts.filter(([kind]) => kind === 'rollout').map(([, id]) => id),
          recordIds: parts.filter(([kind]) => kind === 'project').map(([, id]) => id),
        }),
      });
      if (!response.ok) return;
      const payload = (await response.json().catch(() => ({}))) as { rooms?: Record<string, TeamChatRoomSummary> };
      setSummaries(payload.rooms ?? {});
    } catch {
      // No counts.
    } finally {
      setLoaded(true);
    }
  }, [key]);

  useEffect(() => {
    void load();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [load, closedAt]);

  const clear = useCallback((room: TeamChatRoom) => {
    const roomKey = teamChatRoomKey(room);
    setSummaries((current) => (current[roomKey]?.unread ? { ...current, [roomKey]: { ...current[roomKey], unread: 0 } } : current));
  }, []);

  return { summaries, loaded, clear };
}
