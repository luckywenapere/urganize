/**
 * What the keyboard left visible last time, so the assistant's box can start
 * moving WITH the keyboard instead of after it.
 *
 * iOS says how much of the page the keyboard covers only once the keyboard has
 * finished sliding (about 300ms). A box that waits for that number sits behind
 * the keyboard, then jumps. The number is the same every time on one phone, so
 * it is remembered and used at the moment of the tap; the real reading corrects
 * it if the keyboard has changed.
 */

const KEY = 'urganize:keyboard-visible-height';

/** The strip Safari's address pill takes at the bottom of the page. */
const ADDRESS_STRIP_PX = 48;

/**
 * Below the status bar (47px), an iPhone's keyboard with its suggestions and
 * arrows covers about 393px, or 418px on the largest phones. With the pill's
 * strip on top of that it is 435px or more. In between is the line.
 */
const STATUS_BAR_PX = 47;
const STRIP_LEFT_OUT_FROM_PX = 425;

/**
 * How much of the visible height is under Safari's address pill.
 *
 * Safari 26 floats its address as a pill over the page while the keyboard is
 * up, and is not consistent about whether that strip counts as visible: a Dec
 * 23, 2026 recording had it counted, a Dec 25 screenshot did not. When more of
 * the screen is gone than a keyboard alone can take, it is already left out.
 * Anything unclear (a small phone, a shorter keyboard, a phone on its side)
 * keeps the strip: a gap is better than a pill over what you are typing.
 */
export function addressStripPx(input: { height: number; screenHeight: number; pill: boolean }): number {
  if (!input.pill) return 0;
  const covered = input.screenHeight - STATUS_BAR_PX - input.height;
  return covered >= STRIP_LEFT_OUT_FROM_PX ? 0 : ADDRESS_STRIP_PX;
}

/**
 * The height to move to on a tap, or null to wait for the real reading: nothing
 * remembered, or a number that cannot be a keyboard on this screen.
 */
export function expectedHeight(input: { remembered: number | null; layoutHeight: number }): number | null {
  const { remembered, layoutHeight } = input;
  if (remembered === null || remembered < layoutHeight * 0.2 || remembered > layoutHeight - 150) return null;
  return remembered;
}

/** Kept per screen width, so turning the phone does not mix the two up. */
export function readRememberedHeight(width: number): number | null {
  try {
    const value = Number(window.localStorage.getItem(`${KEY}:${width}`));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

export function writeRememberedHeight(width: number, height: number): void {
  try {
    window.localStorage.setItem(`${KEY}:${width}`, String(height));
  } catch {
    // Private browsing: the box waits for the keyboard, as on a first visit.
  }
}

export function forgetRememberedHeight(width: number): void {
  try {
    window.localStorage.removeItem(`${KEY}:${width}`);
  } catch {
    // Nothing was kept.
  }
}
