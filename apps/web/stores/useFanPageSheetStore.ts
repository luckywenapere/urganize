import { create } from 'zustand';

/**
 * Which drop the Fan page sheet is open for (#1676). The menu row opens it from
 * either surface (the rail card or the phone's folded menu); the one sheet in
 * WorkspaceView reads it. Null means closed.
 */
type FanPageSheetState = {
  releaseId: string | null;
  open: (releaseId: string) => void;
  close: () => void;
};

export const useFanPageSheetStore = create<FanPageSheetState>((set) => ({
  releaseId: null,
  open: (releaseId) => set({ releaseId }),
  close: () => set({ releaseId: null }),
}));
