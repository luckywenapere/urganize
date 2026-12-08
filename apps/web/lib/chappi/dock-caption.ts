// The pinned Chappi box on a phone (HomeAskBar). Kept here so the rule and the
// words live in one place and a test can hold them (#1553).

export type DockVariant = 'home' | 'swipe' | 'page';

/** The box on a rollout page, where the team chat is the top bar's button: what
 *  you type here only Chappi sees. */
export const ROLLOUT_BOX_PLACEHOLDER = 'Ask Chappi, just you';

/**
 * Whether the "can get things wrong" line prints under the box.
 *
 * On 'page' (an artist, a rollout, a project, every other pushed phone screen)
 * the box floats over a list that scrolls under it, and the line, which has no
 * background, printed straight over the rows (#1553). There it is left out; it
 * stays where the box sits over the chat or the wallpaper ('home', 'swipe',
 * which includes Ask Chappi) and under the chat's own box.
 */
export function dockShowsDisclaimer(variant: DockVariant): boolean {
  if (variant === 'page') return false;
  return true;
}
