/**
 * Kill switch for your path on Home (#1614). On unless set to 'false'
 * (turned on 23 Dec 2026, Oyin, #1621). There is no
 * second opt-in: the path shows only on the three-tab phone Home, so whoever
 * has three tabs on sees it. Its own module so the pure rules
 * in ./rollout-path stay free of build-time values.
 */
export function isRolloutPathEnabled(): boolean {
  return process.env.NEXT_PUBLIC_FEATURE_ROLLOUT_PATH !== 'false';
}
