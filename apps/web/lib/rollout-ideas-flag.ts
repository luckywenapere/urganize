// On its own so AppShell, which every page loads, can read the switch without
// the planner code behind lib/rollout-ideas.ts (#1786, PERFORMANCE.md).

/**
 * NEXT_PUBLIC_FEATURE_ROLLOUT_IDEAS: the Ideas card and every
 * /api/releases/[id]/ideas route (404 when off). ON unless set to 'false'.
 */
export const isRolloutIdeasEnabled = (): boolean =>
  process.env.NEXT_PUBLIC_FEATURE_ROLLOUT_IDEAS !== 'false';
