import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  RUBBER_BAND_PX,
  clampDrag,
  describeRole,
  initialsFor,
  lerpIndicator,
  lockDirection,
  readSwipeNavQuery,
  readUrgansLink,
  resolveSwipeNav,
  settleIndex,
  springAtRest,
  springStep,
  swipeAreaForPath,
  swipeTabForPath,
} from './swipe-nav';

describe('swipe navigation switch', () => {
  it('is on by default, with swipe_nav: false and the kill switch as the only ways off', () => {
    expect(resolveSwipeNav({ metadata: {} })).toBe(true);
    expect(resolveSwipeNav({ metadata: null })).toBe(true);
    expect(resolveSwipeNav({ metadata: undefined })).toBe(true);
    expect(resolveSwipeNav({ metadata: { swipe_nav: true } })).toBe(true);
    expect(resolveSwipeNav({ metadata: { swipe_nav: 'yes' } })).toBe(true);
    expect(resolveSwipeNav({ metadata: { swipe_nav: false } })).toBe(false);
    expect(resolveSwipeNav({ metadata: { swipe_nav: 'false' } })).toBe(false);
    expect(resolveSwipeNav({ allOff: true, metadata: { swipe_nav: true } })).toBe(false);
    expect(resolveSwipeNav({ allOff: false, metadata: {} })).toBe(true);
  });

  it('reads ?nav= as on, off or nothing', () => {
    expect(readSwipeNavQuery('swipe')).toBe(true);
    expect(readSwipeNavQuery('classic')).toBe(false);
    expect(readSwipeNavQuery('other')).toBeNull();
    expect(readSwipeNavQuery(null)).toBeNull();
  });
});

describe('tabs and areas', () => {
  it('knows the two tab routes and nothing else', () => {
    // Team moved to the account page (Nov 1, 2026): a pushed page now.
    expect(swipeTabForPath('/team')).toBeNull();
    expect(swipeTabForPath('/chappi/')).toBe('urgans');
    // Home, the artist list, moved to /home (Oct 30, 2026); the old
    // address still shows it.
    expect(swipeTabForPath('/home')).toBe('artists');
    expect(swipeTabForPath('/home/')).toBe('artists');
    expect(swipeTabForPath('/artistes')).toBe('artists');
    expect(swipeTabForPath('/artistes/abc')).toBeNull();
    expect(swipeTabForPath('/artistes/abc')).toBeNull();
  });

  it('reads /home?release= as a drop pushed over Home, not as the Artists tab', () => {
    expect(swipeTabForPath('/home', '?release=r1')).toBeNull();
    expect(swipeTabForPath('/home', 'release=r1&scene=brief')).toBeNull();
    expect(swipeTabForPath('/home', new URLSearchParams('release=r1'))).toBeNull();
    expect(swipeTabForPath('/home', '?settings=team')).toBe('artists');
    expect(swipeTabForPath('/home', '')).toBe('artists');
    expect(swipeAreaForPath('/home', '?release=r1')).toBe('artists');
  });

  it('lights Artists on catalogue screens and nothing on settings', () => {
    expect(swipeAreaForPath('/home')).toBe('artists');
    expect(swipeAreaForPath('/artistes/abc')).toBe('artists');
    expect(swipeAreaForPath('/artistes/abc')).toBe('artists');
    expect(swipeAreaForPath('/artistes/abc/records/r1')).toBe('artists');
    expect(swipeAreaForPath('/drops/x')).toBe('artists');
    expect(swipeAreaForPath('/opportunities')).toBeNull();
  });
});

describe('gestures', () => {
  it('waits 10px, then picks an axis with a 1.2 bias', () => {
    expect(lockDirection(5, 5)).toBe('undecided');
    expect(lockDirection(13, 10)).toBe('horizontal');
    expect(lockDirection(12, 10)).toBe('vertical');
    expect(lockDirection(0, -20)).toBe('vertical');
  });

  it('gives at most 24px past the first and last page', () => {
    expect(clampDrag(200, 0, 3)).toBe(RUBBER_BAND_PX);
    expect(clampDrag(-200, 2, 3)).toBe(-RUBBER_BAND_PX);
    expect(clampDrag(10, 0, 3)).toBe(5);
    expect(clampDrag(-150, 0, 3)).toBe(-150);
  });

  it('settles past half the width or on a fast flick, else snaps back', () => {
    const base = { count: 3, width: 390 };
    expect(settleIndex({ ...base, index: 0, dx: -200, velocity: 0 })).toBe(1);
    expect(settleIndex({ ...base, index: 0, dx: -100, velocity: 0 })).toBe(0);
    expect(settleIndex({ ...base, index: 0, dx: -40, velocity: -800 })).toBe(1);
    expect(settleIndex({ ...base, index: 1, dx: 60, velocity: 900 })).toBe(0);
    expect(settleIndex({ ...base, index: 2, dx: -300, velocity: -900 })).toBe(2);
  });
});

describe('the spring', () => {
  it('settles in about 350ms without visible overshoot', () => {
    let state = { position: 0, velocity: 0 };
    let t = 0;
    let max = 0;
    while (!springAtRest(state, 1) && t < 2) {
      state = springStep(state, 1, 1 / 120);
      t += 1 / 120;
      max = Math.max(max, state.position);
    }
    expect(t).toBeLessThan(0.6);
    expect(max).toBeLessThan(1.02);
  });

  it('lerps the underline between two tabs', () => {
    const rects = [
      { left: 0, width: 50 },
      { left: 70, width: 60 },
    ];
    expect(lerpIndicator(rects, 0)).toEqual({ left: 0, width: 50 });
    expect(lerpIndicator(rects, 0.5)).toEqual({ left: 35, width: 55 });
    expect(lerpIndicator(rects, 5)).toEqual({ left: 70, width: 60 });
  });
});

describe('links and labels', () => {
  it('reads sessions, messages and card links', () => {
    expect(readUrgansLink('?s=abc')).toEqual({ session: 'abc', message: null, fromCard: null });
    expect(readUrgansLink('?m=m1')).toEqual({ session: null, message: 'm1', fromCard: null });
    expect(readUrgansLink('?from=card:k1')).toEqual({ session: null, message: null, fromCard: 'k1' });
    expect(readUrgansLink('?from=other')).toEqual({ session: null, message: null, fromCard: null });
  });

  it('writes a short role and initials', () => {
    expect(describeRole('artist-manager')).toBe('Manager');
    expect(describeRole('something')).toBeNull();
    expect(initialsFor('Bisi Dada')).toBe('BD');
    expect(initialsFor('Oyin')).toBe('OY');
    expect(initialsFor('')).toBe('·');
  });
});

describe('flag isolation (guard)', () => {
  const web = join(__dirname, '..');
  const frame = readFileSync(join(web, 'components/app/WorkspaceFrame.tsx'), 'utf8');

  it('ships the phone chrome with the workspace, and each tab behind it as its own download', () => {
    // Every phone draws it (since Oct 19, 2026), so it is not asked for late
    // (#1786). What stays lazy is the tabs a visit may never open.
    expect(frame).toMatch(/^import \{ SwipeFrame \} from '@\/components\/shell\/swipe\/SwipeFrame'/m);
    const swipe = readFileSync(join(web, 'components/shell/swipe/SwipeFrame.tsx'), 'utf8');
    for (const tab of ['ArtistsPageClient', 'TeamPageClient', 'TeamTabCards', 'UrgAnsPane', 'SessionsPane', 'SettingsPane']) {
      // lazyScreen, not next/dynamic: a failed download stays inside the tab
      // and never takes the frame, or Home, down with it.
      expect(swipe).toMatch(new RegExp(`const ${tab} = lazyScreen[<(]`));
      expect(swipe).not.toMatch(new RegExp(`^import .*\\b${tab}\\b`, 'm'));
    }
  });

  it('downloads the other tabs after the work on screen has arrived, or after four seconds', () => {
    const pager = readFileSync(join(web, 'components/shell/swipe/SwipePager.tsx'), 'utf8');
    expect(pager).toMatch(/const waitingForWork = useReleaseStore\(\(state\) => state\.isInitialLoading\)/);
    expect(pager).toMatch(/if \(waitingForWork\) \{\s*const timer = window\.setTimeout\(mountAll, 4000\)/);
  });

  it('keeps the old chrome as the default branch', () => {
    expect(frame).toMatch(/if \(swipeNav && showWorkspaceChrome\)/);
    expect(frame).toMatch(/<BottomBar showHelp=\{showHelpMenu\} \/>/);
  });

  it('styles only under :root[data-swipe-nav] or swipe-only classes', () => {
    const css = readFileSync(join(web, 'app/globals.css'), 'utf8');
    const start = css.indexOf('── Swipe navigation (URG-380)');
    // The block ends where the next section header begins (later sections, like
    // the email confirmation screens, are not the swipe nav's).
    const next = css.indexOf('/* ── ', start);
    const block = css.slice(start, next === -1 ? undefined : next);
    const selectors = block
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('{')
      .map((part) => part.split('}').pop()!.trim())
      .filter((sel) => sel && !sel.startsWith('@') && !/^(from|to)$/.test(sel));
    for (const selector of selectors) {
      expect(selector).toMatch(/data-swipe-nav|\.swipe-/);
    }
  });
});

describe('swipe nav is for phone-width screens only', () => {
  it('needs the account switch on AND a phone-width viewport', async () => {
    const { shouldShowSwipeNav } = await import('./swipe-nav');
    expect(shouldShowSwipeNav({ enabled: true, phoneWidth: true })).toBe(true);
    // Desktop (lg and up) keeps the classic sidebar shell even with the flag on.
    expect(shouldShowSwipeNav({ enabled: true, phoneWidth: false })).toBe(false);
    // Unknown viewport (server render, hydration): classic, so no desktop flash.
    expect(shouldShowSwipeNav({ enabled: true, phoneWidth: null })).toBe(false);
    // ?nav=classic opt-out or the kill switch on a phone.
    expect(shouldShowSwipeNav({ enabled: false, phoneWidth: true })).toBe(false);
    expect(shouldShowSwipeNav({ enabled: null, phoneWidth: true })).toBe(false);
  });

  it('breaks at Tailwind lg: 1023px is a phone, 1024px is desktop', async () => {
    const { SWIPE_NAV_MEDIA_QUERY, SWIPE_NAV_MAX_WIDTH_PX } = await import('./swipe-nav');
    expect(SWIPE_NAV_MAX_WIDTH_PX).toBe(1023);
    expect(SWIPE_NAV_MEDIA_QUERY).toBe('(max-width: 1023px)');
  });

  it('the kill switch and the opt-out still win on a phone', async () => {
    const { resolveSwipeNav, shouldShowSwipeNav } = await import('./swipe-nav');
    expect(shouldShowSwipeNav({ enabled: resolveSwipeNav({ allOff: true, metadata: {} }), phoneWidth: true })).toBe(false);
    expect(shouldShowSwipeNav({ enabled: resolveSwipeNav({ metadata: { swipe_nav: false } }), phoneWidth: true })).toBe(false);
    expect(shouldShowSwipeNav({ enabled: resolveSwipeNav({ metadata: {} }), phoneWidth: true })).toBe(true);
    expect(shouldShowSwipeNav({ enabled: resolveSwipeNav({ metadata: {} }), phoneWidth: false })).toBe(false);
  });

  it('useSwipeNav gates on the media query, follows resizes, and renders classic on the server', async () => {
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const source = readFileSync(join(__dirname, '..', 'stores', 'useSwipeNavStore.ts'), 'utf8');
    const hook = source.slice(source.indexOf('export function useSwipeNav()'));
    expect(hook).toContain('shouldShowSwipeNav({ enabled, phoneWidth })');
    expect(source).toContain('window.matchMedia(SWIPE_NAV_MEDIA_QUERY)');
    expect(source).toMatch(/addEventListener\('change', listener\)/);
    expect(source).toMatch(/useSyncExternalStore\(subscribeViewport, isPhoneWidth, \(\) => false\)/);
  });
});

describe('the swipe tabs', () => {
  it('are Home, Assistant and Sessions, with Team a pushed page that has a way back', async () => {
    const { SWIPE_TABS, swipeBackFor, swipeAreaForPath } = await import('./swipe-nav');
    expect(SWIPE_TABS.map((tab) => tab.key)).toEqual(['artists', 'urgans']);
    expect(swipeTabForPath('/sessions')).toBe('sessions');
    expect(swipeTabForPath('/sessions/')).toBe('sessions');
    expect(swipeBackFor('/team')).toEqual({ href: '/home' });
    expect(swipeAreaForPath('/team')).toBeNull();
  });
});

describe('swipeDocumentTitle', () => {
  it('names each swipe tab with the brand once', async () => {
    const { swipeDocumentTitle } = await import('./swipe-nav');
    expect(swipeDocumentTitle('urgans')).toBe('Ask Chappi | Urganize');
    expect(swipeDocumentTitle('sessions')).toBe('Drop chats | Urganize');
    expect(swipeDocumentTitle('artists')).toBe('Artists | Urganize');
  });
  it('the pager sets it and Directory leaves the brand to the template', async () => {
    const { readFileSync } = await import('node:fs');
    expect(readFileSync('components/shell/swipe/SwipePager.tsx', 'utf8')).toContain('document.title = swipeDocumentTitle(');
    expect(readFileSync('app/(workspace)/plug/page.tsx', 'utf8')).not.toMatch(/Urganize/);
  });
});

describe('the Settings page in the swipe row', () => {
  it('is the fourth page, after the two labelled tabs and the drop chats', async () => {
    const { SWIPE_PAGES, SWIPE_TABS, swipeTabForPath, swipeTabIndex, swipeDocumentTitle } = await import('./swipe-nav');
    expect(SWIPE_TABS).toHaveLength(2);
    expect(SWIPE_PAGES.map((page) => page.key)).toEqual(['artists', 'urgans', 'sessions', 'settings']);
    expect(swipeTabForPath('/account')).toBe('settings');
    expect(swipeTabIndex('settings')).toBe(3);
    expect(swipeDocumentTitle('settings')).toBe('Settings | Urganize');
  });
});

// Two tabs on a phone, the same as the computer (#1320): Home and Ask Chappi.
// The rollout chats are a page inside Ask Chappi, so the underline stays
// under Ask Chappi there and only fades on the way to Settings.
describe('the underline with two tabs', () => {
  it('holds under Ask Chappi on the drop chats, then fades to Settings', async () => {
    const { swipeUnderline } = await import('./swipe-nav');
    expect(swipeUnderline(0)).toEqual({ tab: 0, opacity: 1 });
    expect(swipeUnderline(0.5)).toEqual({ tab: 0.5, opacity: 1 });
    expect(swipeUnderline(1)).toEqual({ tab: 1, opacity: 1 });
    expect(swipeUnderline(2)).toEqual({ tab: 1, opacity: 1 });
    expect(swipeUnderline(2.5)).toEqual({ tab: 1, opacity: 0.5 });
    expect(swipeUnderline(3)).toEqual({ tab: 1, opacity: 0 });
  });
  it('lights Ask Chappi on the drop chats page', async () => {
    const { swipeLitTab } = await import('./swipe-nav');
    expect(swipeLitTab('artists')).toBe('artists');
    expect(swipeLitTab('urgans')).toBe('urgans');
    expect(swipeLitTab('sessions')).toBe('urgans');
    expect(swipeLitTab('settings')).toBeNull();
  });
});
