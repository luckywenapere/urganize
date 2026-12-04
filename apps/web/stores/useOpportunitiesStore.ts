'use client';

import { registerSignOutReset } from '@/lib/sign-out-resets';
import { create } from 'zustand';
import { supabase } from '@/lib/supabase/client';
import { parseOpportunityCreate, parseOpportunityPatch, type OpportunityView } from '@/lib/opportunities';
import { haptic } from '@/lib/haptics';
import { makeTempId, pickFields, removeRow, restoreRow, revertFields, swapTempRow, takeRow } from '@/lib/optimistic';

/** What a form sends. Loose on purpose: the server validates and parses every field. */
type OpportunityInput = Record<string, unknown>;

/**
 * The team's opportunities.
 *
 * Memory only, no localStorage copy: these rows hold names of deals, brands and
 * money, and localStorage outlives a sign-out on a shared machine. Reset on
 * sign-out, with an epoch so a load still on the wire when the account changes
 * cannot land under the next account (the useRelationshipsStore pattern).
 */

type OpportunitiesStore = {
  opportunities: OpportunityView[];
  /** True until the first load settles, so a later visit shows rows not a skeleton. */
  isInitialLoading: boolean;
  error: string | null;
  load: (options?: { force?: boolean }) => Promise<void>;
  create: (input: OpportunityInput) => Promise<{ error: string } | null>;
  update: (id: string, patch: OpportunityInput) => Promise<{ error: string } | null>;
  remove: (id: string) => Promise<{ error: string } | null>;
};

const FRESH_MS = 15_000;
let loadedAt = 0;
let inFlight: Promise<void> | null = null;
let epoch = 0;

async function authHeaders(): Promise<HeadersInit | null> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const token = session?.access_token || '';
  if (!token) return null;
  return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
}

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const body = await response.json();
    if (body && typeof body.error === 'string' && body.error) return body.error;
  } catch {
    // Non-JSON body; fall through.
  }
  return fallback;
}

const SIGNED_OUT = 'You are signed out. Sign in and try again.';
const OFFLINE = 'Could not reach the server. Check your connection.';

export const useOpportunitiesStore = create<OpportunitiesStore>((set, get) => ({
  opportunities: [],
  isInitialLoading: true,
  error: null,

  load: async (options) => {
    const force = options?.force === true;
    if (!force && inFlight) return inFlight;
    if (!force && Date.now() - loadedAt < FRESH_MS && get().opportunities.length > 0) return;

    const startedIn = epoch;
    const run = (async () => {
      try {
        const headers = await authHeaders();
        if (!headers) {
          if (startedIn === epoch) set({ isInitialLoading: false });
          return;
        }
        const response = await fetch('/api/opportunities', { headers, cache: 'no-store' });
        if (startedIn !== epoch) return;
        if (!response.ok) {
          set({
            isInitialLoading: false,
            error: await readError(response, 'Could not load your opportunities.'),
          });
          return;
        }
        const body = (await response.json().catch(() => null)) as { opportunities?: OpportunityView[] } | null;
        if (startedIn !== epoch) return;
        set({
          opportunities: Array.isArray(body?.opportunities) ? body.opportunities : [],
          isInitialLoading: false,
          error: null,
        });
        loadedAt = Date.now();
      } catch {
        if (startedIn === epoch) set({ isInitialLoading: false, error: OFFLINE });
      }
    })();

    inFlight = run;
    try {
      await run;
    } finally {
      if (inFlight === run) inFlight = null;
    }
  },

  create: async (input) => {
    const headers = await authHeaders();
    if (!headers) return { error: SIGNED_OUT };
    // Shown at once (#1514): a stand-in row joins the list if the input is one
    // the server will take, swapped for the saved row or taken out on failure.
    const parsed = parseOpportunityCreate(input);
    const tempId = makeTempId('pending-opportunity');
    if ('value' in parsed) {
      const nowIso = new Date().toISOString();
      const pending: OpportunityView = { ...parsed.value, id: tempId, createdAt: nowIso, updatedAt: nowIso };
      set((state) => ({ opportunities: [pending, ...state.opportunities] }));
    }
    const dropPending = () => {
      set((state) => ({ opportunities: removeRow(state.opportunities, tempId) }));
      haptic('warning');
    };
    try {
      const response = await fetch('/api/opportunities', {
        method: 'POST',
        headers,
        body: JSON.stringify(input),
      });
      if (!response.ok) {
        dropPending();
        return { error: await readError(response, 'Could not add that opportunity.') };
      }
      const body = (await response.json()) as { opportunity: OpportunityView };
      set((state) => ({
        opportunities: state.opportunities.some((item) => item.id === tempId)
          ? swapTempRow(state.opportunities, tempId, body.opportunity)
          : [body.opportunity, ...removeRow(state.opportunities, body.opportunity.id)],
      }));
      return null;
    } catch {
      dropPending();
      return { error: OFFLINE };
    }
  },

  update: async (id, patch) => {
    const headers = await authHeaders();
    if (!headers) return { error: SIGNED_OUT };
    // Shown at once (#1514). On a refusal only this edit's fields go back,
    // and only where nothing newer has changed them.
    const parsedPatch = parseOpportunityPatch(patch);
    const applied: Partial<OpportunityView> = 'value' in parsedPatch ? parsedPatch.value : {};
    const target = get().opportunities.find((item) => item.id === id);
    const before = target ? pickFields(target, applied) : null;
    if (before) {
      set((state) => ({
        opportunities: state.opportunities.map((item) => (item.id === id ? { ...item, ...applied } : item)),
      }));
    }
    const rollback = () => {
      if (before) {
        set((state) => ({
          opportunities: state.opportunities.map((item) => (item.id === id ? revertFields(item, before, applied) : item)),
        }));
      }
      haptic('warning');
    };
    try {
      const response = await fetch(`/api/opportunities/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(patch),
      });
      if (!response.ok) {
        rollback();
        return { error: await readError(response, 'Could not save that.') };
      }
      const body = (await response.json()) as { opportunity: OpportunityView };
      set((state) => ({
        opportunities: state.opportunities.map((item) => (item.id === id ? body.opportunity : item)),
      }));
      return null;
    } catch {
      rollback();
      return { error: OFFLINE };
    }
  },

  remove: async (id) => {
    const headers = await authHeaders();
    if (!headers) return { error: SIGNED_OUT };
    // Gone at once (#1514); a refusal puts it back where it was.
    const taken = takeRow(get().opportunities, id);
    set((state) => ({ opportunities: removeRow(state.opportunities, id) }));
    const rollback = () => {
      if (taken.removed) {
        const removed = taken.removed;
        set((state) => ({ opportunities: restoreRow(state.opportunities, removed, taken.index) }));
      }
      haptic('warning');
    };
    try {
      const response = await fetch(`/api/opportunities/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers,
      });
      if (!response.ok) {
        rollback();
        return { error: await readError(response, 'Could not remove that opportunity.') };
      }
      return null;
    } catch {
      rollback();
      return { error: OFFLINE };
    }
  },
}));

/** Called on sign-out. Bumps the epoch so a load already on the wire cannot land. */
export function resetOpportunitiesStore(): void {
  epoch += 1;
  loadedAt = 0;
  inFlight = null;
  useOpportunitiesStore.setState({ opportunities: [], isInitialLoading: true, error: null });
}

// Sign-out: see lib/sign-out-resets.ts (runs from lib/auth-store.ts).
registerSignOutReset('opportunities', resetOpportunitiesStore);
