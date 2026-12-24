import { create } from 'zustand';

/**
 * The open/closed state of the "Use Google for voice?" question and whoever is
 * waiting on the answer (the useAiConsentStore shape). The screen is
 * components/ai/GoogleVoiceSheet.tsx, mounted once by AppShell.
 */
type GoogleVoiceState = {
  open: boolean;
  waiters: Array<(agreed: boolean) => void>;
  ask: () => Promise<boolean>;
  answer: (agreed: boolean) => void;
};

export const useGoogleVoiceStore = create<GoogleVoiceState>((set, get) => ({
  open: false,
  waiters: [],
  ask: () =>
    new Promise<boolean>((resolve) => {
      set((state) => ({ open: true, waiters: [...state.waiters, resolve] }));
    }),
  answer: (agreed) => {
    const { waiters } = get();
    set({ open: false, waiters: [] });
    for (const resolve of waiters) resolve(agreed);
  },
}));
