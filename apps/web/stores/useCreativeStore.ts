'use client';

// The creative's side of the portal (issue #1507): their profile, the open
// jobs for their kinds of work, and their own jobs. Memory only, never
// persisted: the lists change by the minute (another creative can pick a job
// at any moment), and a stale "open" job is one somebody already took.

import { create } from 'zustand';
import { supabase } from '@/lib/supabase/client';
import { registerSignOutReset } from '@/lib/sign-out-resets';
import type { CreativeKind, CreativeRequestView } from '@/lib/creative-portal';

export type CreativeMe = {
  kinds: CreativeKind[];
  kindLabels: string[];
  workUrl: string | null;
  minPriceKobo: number | null;
  paused: boolean;
  canBePaid: boolean;
  owedKobo: number;
  jobsEnabled: boolean;
};

type State = {
  /** undefined while unknown, null for a portal member who is not a creative. */
  me: CreativeMe | null | undefined;
  open: CreativeRequestView[];
  mine: CreativeRequestView[];
  sentByRequest: Record<string, number>;
  earnedKobo: number;
  jobsLoaded: boolean;
  jobsError: string;
  loadMe: (options?: { force?: boolean }) => Promise<void>;
  loadJobs: () => Promise<void>;
  pick: (requestId: string) => Promise<{ ok: true } | { ok: false; error: string; taken: boolean }>;
  deliver: (requestId: string, input: { note: string; links: string[] }) => Promise<{ ok: true } | { ok: false; error: string }>;
};

async function authHeader(): Promise<Record<string, string>> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {};
}

const NETWORK_ERROR = 'Could not reach Urganize. Check your connection and try again.';

let meInFlight: Promise<void> | null = null;

const initial = {
  me: undefined,
  open: [],
  mine: [],
  sentByRequest: {},
  earnedKobo: 0,
  jobsLoaded: false,
  jobsError: '',
};

export const useCreativeStore = create<State>((set, get) => ({
  ...initial,

  loadMe: async (options) => {
    if (!options?.force && get().me !== undefined) return;
    if (meInFlight) return meInFlight;
    meInFlight = (async () => {
      try {
        const response = await fetch('/api/curator/creative/me', { headers: await authHeader() });
        if (!response.ok) {
          set({ me: null });
          return;
        }
        const payload = (await response.json().catch(() => ({}))) as { creative?: CreativeMe | null };
        set({ me: payload.creative ?? null });
      } catch {
        // Unknown stays unknown: the tabs simply do not appear yet.
      } finally {
        meInFlight = null;
      }
    })();
    return meInFlight;
  },

  loadJobs: async () => {
    try {
      const response = await fetch('/api/curator/creative/requests', { headers: await authHeader() });
      const payload = (await response.json().catch(() => ({}))) as {
        open?: CreativeRequestView[];
        mine?: CreativeRequestView[];
        sentByRequest?: Record<string, number>;
        earnedKobo?: number;
        error?: string;
      };
      if (!response.ok) {
        set({ jobsLoaded: true, jobsError: payload.error || 'Could not load jobs.' });
        return;
      }
      set({
        open: payload.open ?? [],
        mine: payload.mine ?? [],
        sentByRequest: payload.sentByRequest ?? {},
        earnedKobo: payload.earnedKobo ?? 0,
        jobsLoaded: true,
        jobsError: '',
      });
    } catch {
      set({ jobsLoaded: true, jobsError: NETWORK_ERROR });
    }
  },

  pick: async (requestId) => {
    try {
      const response = await fetch(`/api/curator/creative/requests/${requestId}/pick`, {
        method: 'POST',
        headers: await authHeader(),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string; code?: string };
      if (!response.ok) {
        const taken = payload.code === 'taken';
        if (taken) set({ open: get().open.filter((job) => job.id !== requestId) });
        return { ok: false, error: payload.error || 'Could not pick it. Try again.', taken };
      }
      await get().loadJobs();
      return { ok: true };
    } catch {
      return { ok: false, error: NETWORK_ERROR, taken: false };
    }
  },

  deliver: async (requestId, input) => {
    try {
      const response = await fetch(`/api/curator/creative/requests/${requestId}/deliver`, {
        method: 'POST',
        headers: { ...(await authHeader()), 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) return { ok: false, error: payload.error || 'Could not send it. Try again.' };
      await get().loadJobs();
      return { ok: true };
    } catch {
      return { ok: false, error: NETWORK_ERROR };
    }
  },
}));

export function resetCreativeStore(): void {
  meInFlight = null;
  useCreativeStore.setState({ ...initial });
}

registerSignOutReset('creative-jobs', resetCreativeStore);
