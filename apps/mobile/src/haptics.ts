import type { HapticKind } from '@urganize/native-bridge';

/**
 * Buzzes for the page's `haptic` request (#1514).
 *
 * expo-haptics is loaded lazily and only if its native half is in this build.
 * The JavaScript of this shell can arrive over the air, so it can run on a
 * binary built before expo-haptics was added; requiring the module there would
 * throw at startup and take the whole app down. `hapticsAvailable()` is what
 * decides whether the shell advertises `haptic` at all, so an older binary
 * tells the page "unsupported" and the page stays silent.
 */
type HapticsModule = typeof import('expo-haptics');

let cached: HapticsModule | null | undefined;

function load(): HapticsModule | null {
  if (cached !== undefined) return cached;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requireOptionalNativeModule } = require('expo') as typeof import('expo');
    if (!requireOptionalNativeModule('ExpoHaptics')) {
      cached = null;
      return cached;
    }
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cached = require('expo-haptics') as HapticsModule;
  } catch {
    cached = null;
  }
  return cached;
}

export function hapticsAvailable(): boolean {
  return load() !== null;
}

export async function playHaptic(kind: HapticKind): Promise<void> {
  const haptics = load();
  if (!haptics) throw new Error('This app version cannot buzz.');
  if (kind === 'light') {
    await haptics.impactAsync(haptics.ImpactFeedbackStyle.Light);
  } else if (kind === 'success') {
    await haptics.notificationAsync(haptics.NotificationFeedbackType.Success);
  } else {
    await haptics.notificationAsync(haptics.NotificationFeedbackType.Warning);
  }
}
