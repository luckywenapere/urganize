import { describe, expect, it } from 'vitest';
import { RECENT_ITEM_WINDOW_MS, isRecentlyCreated, recentItemEnterClass } from './recent-items';

const NOW = Date.parse('2026-12-04T10:00:00.000Z');
const ago = (ms: number) => new Date(NOW - ms).toISOString();

describe('isRecentlyCreated', () => {
  it('counts an item created a moment ago', () => {
    expect(isRecentlyCreated(ago(500), NOW)).toBe(true);
  });

  it('counts an item right at the edge of the window', () => {
    expect(isRecentlyCreated(ago(RECENT_ITEM_WINDOW_MS), NOW)).toBe(true);
  });

  it('does not count an item older than the window', () => {
    expect(isRecentlyCreated(ago(RECENT_ITEM_WINDOW_MS + 1), NOW)).toBe(false);
    expect(isRecentlyCreated(ago(3_600_000), NOW)).toBe(false);
  });

  it('tolerates a server clock slightly ahead of the device', () => {
    expect(isRecentlyCreated(ago(-1500), NOW)).toBe(true);
  });

  it('does not count a time well in the future', () => {
    expect(isRecentlyCreated(ago(-60_000), NOW)).toBe(false);
  });

  it('answers false for a missing or unreadable date', () => {
    expect(isRecentlyCreated(undefined, NOW)).toBe(false);
    expect(isRecentlyCreated(null, NOW)).toBe(false);
    expect(isRecentlyCreated('', NOW)).toBe(false);
    expect(isRecentlyCreated('not a date', NOW)).toBe(false);
  });
});

describe('recentItemEnterClass', () => {
  it('gives a new item the enter class and an old one nothing', () => {
    expect(recentItemEnterClass(ago(100), NOW)).toBe('item-enter');
    expect(recentItemEnterClass(ago(60_000), NOW)).toBe('');
  });
});
