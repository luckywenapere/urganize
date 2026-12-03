'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { isTeamChatOn } from '@/lib/team-chat';

/**
 * Unread team chat messages per rollout, for the dots in the rollouts lists
 * (#1483). Read on arrival and whenever the screen comes back into view.
 * `clear` hides a rollout's dot at once when its chat is opened (the chat
 * itself tells the server it was read).
 */
export function useRolloutUnread(releaseIds: string[]): { unread: Record<string, number>; clear: (id: string) => void } {
  const [unread, setUnread] = useState<Record<string, number>>({});
  const key = [...releaseIds].sort().join(',');

  const load = useCallback(async () => {
    if (!isTeamChatOn() || !key) return;
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return;
      const response = await fetch('/api/team-chat/unread', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ releaseIds: key.split(',') }),
      });
      if (!response.ok) return;
      const payload = (await response.json().catch(() => ({}))) as { unread?: Record<string, number> };
      setUnread(payload.unread ?? {});
    } catch {
      // No dots is the safe answer.
    }
  }, [key]);

  useEffect(() => {
    void load();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [load]);

  const clear = useCallback((id: string) => {
    setUnread((current) => {
      if (!current[id]) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
  }, []);

  return { unread, clear };
}
