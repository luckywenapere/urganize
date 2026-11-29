import { create } from 'zustand';

/**
 * The activity page (#1446) is a route, but the activity's state, its saves
 * and its completion sheets all live in the task engine (TaskUIEngine), which
 * is mounted beside the pages rather than above them. So the page exposes an
 * empty element here and the engine portals the detail into it: one place
 * owns the data, the page owns where it sits (the rollout-menu slot pattern,
 * stores/useRailMenuStore.ts).
 */
type ActivityPageState = {
  /** The page's empty element, or null when no activity page is mounted. */
  slot: HTMLElement | null;
  /** The activity the engine is currently drawing into the slot. */
  filledFor: string | null;
  /** The activity just closed, so the list it returns to can mark it. */
  lastViewedId: string | null;
  setSlot: (slot: HTMLElement | null) => void;
  setFilledFor: (taskId: string | null) => void;
  markViewed: (taskId: string | null) => void;
};

let clearTimer: ReturnType<typeof setTimeout> | null = null;

/** How long the list keeps the "just viewed" mark. */
export const LAST_VIEWED_MARK_MS = 4000;

export const useActivityPageStore = create<ActivityPageState>((set) => ({
  slot: null,
  filledFor: null,
  lastViewedId: null,
  // A stable function, so a callback ref built on it never changes identity
  // (a new ref every render would unmount the portalled detail each time).
  setSlot: (slot) => set({ slot }),
  setFilledFor: (filledFor) => set({ filledFor }),
  markViewed: (taskId) => {
    if (clearTimer) clearTimeout(clearTimer);
    set({ lastViewedId: taskId });
    if (taskId) {
      clearTimer = setTimeout(() => {
        clearTimer = null;
        set({ lastViewedId: null });
      }, LAST_VIEWED_MARK_MS);
    }
  },
}));
