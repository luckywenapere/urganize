/**
 * One way to buzz the phone (#1514). Every haptic in the product goes through
 * `haptic()`, so the kinds, their strength and the rules about when NOT to buzz
 * live in one place.
 *
 * Where it works:
 *  - Our app (iOS and Android): through the shell's `haptic` request, only on a
 *    build that has expo-haptics (older builds do not advertise it).
 *  - An Android browser: `navigator.vibrate`.
 *  - Safari on an iPhone: nowhere. Apple gives websites no way to buzz, so this
 *    is silent there by design.
 *
 * Kinds, and the rule for choosing one:
 *  - `light`: a tap that changes something (switching tabs, a main button).
 *  - `success`: finishing something (an activity, a plan, a pitch sent).
 *  - `warning`: the app said no (a refused save).
 * Never on scrolling, typing or hovering: a buzz that fires constantly stops
 * meaning anything.
 */
import type { HapticKind } from '@urganize/native-bridge';
import { request, shellSupports } from '@/lib/native-bridge';

export type { HapticKind };

/** navigator.vibrate patterns, in ms. Kept short: a long buzz reads as an error. */
export const VIBRATE_PATTERNS: Record<HapticKind, number | number[]> = {
  light: 8,
  success: [10, 40, 18],
  warning: [24, 60, 24],
};

/** Two buzzes closer than this are one gesture (a double fire from one tap). */
export const HAPTIC_MIN_GAP_MS = 60;

export type HapticRoute = 'shell' | 'vibrate' | 'none';

/** Pure: which way this buzz goes out, or whether it is dropped. */
export function decideHaptic(input: {
  shellCanBuzz: boolean;
  canVibrate: boolean;
  now: number;
  lastAt: number | null;
}): HapticRoute {
  if (input.lastAt !== null && input.now - input.lastAt >= 0 && input.now - input.lastAt < HAPTIC_MIN_GAP_MS) {
    return 'none';
  }
  if (input.shellCanBuzz) return 'shell';
  if (input.canVibrate) return 'vibrate';
  return 'none';
}

let lastAt: number | null = null;

/** Buzz the phone if this device can. Never throws, never waits. */
export function haptic(kind: HapticKind): void {
  if (typeof window === 'undefined') return;
  try {
    const canVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
    const now = Date.now();
    const route = decideHaptic({ shellCanBuzz: shellSupports('haptic'), canVibrate, now, lastAt });
    if (route === 'none') return;
    lastAt = now;
    if (route === 'shell') {
      void request('haptic', { kind }).catch(() => {});
    } else {
      navigator.vibrate(VIBRATE_PATTERNS[kind]);
    }
  } catch {
    // A buzz is a nicety; nothing depends on it.
  }
}
