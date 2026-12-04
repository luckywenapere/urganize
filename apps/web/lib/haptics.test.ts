import { describe, expect, it } from 'vitest';
import { decideHaptic, HAPTIC_MIN_GAP_MS, VIBRATE_PATTERNS } from './haptics';

const base = { shellCanBuzz: false, canVibrate: false, now: 1_000, lastAt: null as number | null };

describe('decideHaptic', () => {
  it('prefers the app shell when it can buzz', () => {
    expect(decideHaptic({ ...base, shellCanBuzz: true, canVibrate: true })).toBe('shell');
  });

  it('falls back to navigator.vibrate in a browser that has it', () => {
    expect(decideHaptic({ ...base, canVibrate: true })).toBe('vibrate');
  });

  it('stays silent where nothing can buzz (Safari on an iPhone)', () => {
    expect(decideHaptic(base)).toBe('none');
  });

  it('drops a second buzz inside the gap, so one tap is one buzz', () => {
    expect(decideHaptic({ ...base, canVibrate: true, lastAt: 1_000 - (HAPTIC_MIN_GAP_MS - 1) })).toBe('none');
  });

  it('allows a buzz once the gap has passed', () => {
    expect(decideHaptic({ ...base, canVibrate: true, lastAt: 1_000 - HAPTIC_MIN_GAP_MS })).toBe('vibrate');
  });

  it('ignores a last buzz from the future (clock moved back)', () => {
    expect(decideHaptic({ ...base, canVibrate: true, lastAt: 5_000 })).toBe('vibrate');
  });
});

describe('VIBRATE_PATTERNS', () => {
  it('keeps every buzz under a fifth of a second, so none reads as an error', () => {
    for (const pattern of Object.values(VIBRATE_PATTERNS)) {
      const total = Array.isArray(pattern) ? pattern.reduce((a, b) => a + b, 0) : pattern;
      expect(total).toBeLessThan(200);
    }
  });
});
