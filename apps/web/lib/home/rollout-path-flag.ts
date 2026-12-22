/**
 * Kill switch for your path on Home (#1614). Off unless set. There is no
 * second opt-in: the path shows only on the three-tab phone Home, so whoever
 * has three tabs on sees it once this is on. Its own module so the pure rules
 * in ./rollout-path stay free of build-time values.
 */
export function isRolloutPathEnabled(): boolean {
  return process.env.NEXT_PUBLIC_FEATURE_ROLLOUT_PATH === 'true';
}
