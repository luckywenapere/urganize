import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FAN_PAGE_GROUND, luminance, tintFromHex, tintFromPixels } from './cover-tint';

const rgb = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as [number, number, number];
const whiteContrast = (hex: string) => 1.05 / (luminance(rgb(hex)) + 0.05);

describe('cover tint', () => {
  it('averages the pixels and leaves a dark colour alone', () => {
    expect(tintFromPixels([20, 40, 60, 255, 40, 60, 80, 255])).toBe('#1e3246');
  });

  it('ignores see-through pixels, and says nothing when all are', () => {
    expect(tintFromPixels([20, 40, 60, 255, 255, 255, 255, 0])).toBe('#14283c');
    expect(tintFromPixels([255, 255, 255, 0])).toBeNull();
  });

  it('dims bright covers until white text reads at 7:1, keeping the hue', () => {
    for (const bright of ['#ffffff', '#4aa0ff', '#ffee00']) expect(whiteContrast(tintFromHex(bright))).toBeGreaterThanOrEqual(7);
    const [r, g, b] = rgb(tintFromHex('#4aa0ff'));
    expect(b).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(r);
  });

  it('falls back to the dark ground on a colour it cannot read', () => {
    expect(tintFromHex('tomato')).toBe(FAN_PAGE_GROUND);
  });
});

describe('fan pages reach the top of the phone', () => {
  // iPhone Safari clips a pinned layer below the status bar and colours the gap
  // from it, so the backdrop has to scroll with the page.
  it.each([
    'components/fans/FanPage.tsx',
    'app/buy/[token]/loading.tsx',
    'app/m/[artist]/[release]/loading.tsx',
  ])('%s has no pinned full-screen layer', (file) => {
    expect(readFileSync(resolve(__dirname, '..', file), 'utf8')).not.toMatch(/\bfixed inset-0\b/);
  });
});
