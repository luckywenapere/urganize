import { describe, expect, it } from 'vitest';
import { addressStripPx, expectedHeight } from './keyboard-memory';

describe('addressStripPx', () => {
  const phone = { screenHeight: 844, pill: true };

  it('is nothing when the visible height already leaves the pill out (Dec 25 screenshot)', () => {
    expect(addressStripPx({ ...phone, height: 362 })).toBe(0);
  });

  it('is the strip when Safari counts the pill as visible (Dec 23 recording)', () => {
    expect(addressStripPx({ ...phone, height: 404 })).toBe(48);
  });

  it('keeps the strip when it cannot tell: a shorter keyboard, a small phone, a phone on its side', () => {
    expect(addressStripPx({ ...phone, height: 450 })).toBe(48);
    expect(addressStripPx({ pill: true, screenHeight: 667, height: 340 })).toBe(48);
    expect(addressStripPx({ pill: true, screenHeight: 390, height: 120 })).toBe(48);
  });

  it('is nothing where there is no pill', () => {
    expect(addressStripPx({ screenHeight: 844, height: 404, pill: false })).toBe(0);
  });
});

describe('expectedHeight', () => {
  it('is the remembered height when it could be a keyboard on this screen', () => {
    expect(expectedHeight({ remembered: 362, layoutHeight: 745 })).toBe(362);
  });

  it('is null when there is nothing to go by', () => {
    expect(expectedHeight({ remembered: null, layoutHeight: 745 })).toBeNull();
    expect(expectedHeight({ remembered: 700, layoutHeight: 745 })).toBeNull();
    expect(expectedHeight({ remembered: 40, layoutHeight: 745 })).toBeNull();
  });
});
