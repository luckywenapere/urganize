import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fieldForTap, focusOffTop, isIosTouch, isPlainTap, showsAddressPill, takesTyping } from './focus-in-place';

const IPHONE_SAFARI_26 =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';
const IPHONE_SAFARI_18 = IPHONE_SAFARI_26.replace('Version/26.1', 'Version/18.6');
const IPHONE_CHROME =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1';
const IPHONE_WEBVIEW =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
const MAC_SAFARI =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15';
const ANDROID =
  'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36';

describe('isIosTouch', () => {
  it('is true on an iPhone in any browser, and on an iPad that calls itself a Mac', () => {
    for (const userAgent of [IPHONE_SAFARI_26, IPHONE_CHROME, IPHONE_WEBVIEW]) {
      expect(isIosTouch({ userAgent, maxTouchPoints: 5 })).toBe(true);
    }
    expect(isIosTouch({ userAgent: MAC_SAFARI, maxTouchPoints: 5 })).toBe(true);
  });

  it('is false on a Mac and on Android, which keep the ordinary tap', () => {
    expect(isIosTouch({ userAgent: MAC_SAFARI, maxTouchPoints: 0 })).toBe(false);
    expect(isIosTouch({ userAgent: ANDROID, maxTouchPoints: 5 })).toBe(false);
  });
});

describe('showsAddressPill', () => {
  it('is true only in an iPhone Safari 26+ tab', () => {
    expect(showsAddressPill({ userAgent: IPHONE_SAFARI_26, standalone: false })).toBe(true);
    expect(showsAddressPill({ userAgent: IPHONE_SAFARI_26, standalone: true })).toBe(false);
    for (const userAgent of [IPHONE_SAFARI_18, IPHONE_CHROME, IPHONE_WEBVIEW, MAC_SAFARI, ANDROID]) {
      expect(showsAddressPill({ userAgent, standalone: false })).toBe(false);
    }
  });
});

describe('isPlainTap', () => {
  it('takes a short still touch, not a drag or a long press', () => {
    expect(isPlainTap({ dx: 2, dy: -3, ms: 90 })).toBe(true);
    expect(isPlainTap({ dx: 0, dy: 24, ms: 90 })).toBe(false);
    expect(isPlainTap({ dx: 0, dy: 0, ms: 600 })).toBe(false);
  });
});

describe('takesTyping', () => {
  it('is any field you type in, in every screen', () => {
    expect(takesTyping({ tagName: 'TEXTAREA' })).toBe(true);
    expect(takesTyping({ tagName: 'INPUT', type: 'email' })).toBe(true);
    expect(takesTyping({ tagName: 'DIV', isContentEditable: true })).toBe(true);
  });

  it('leaves pickers, switches and fields you cannot edit to the browser', () => {
    for (const type of ['date', 'time', 'checkbox', 'file']) expect(takesTyping({ tagName: 'INPUT', type })).toBe(false);
    expect(takesTyping({ tagName: 'INPUT', type: 'text', readOnly: true })).toBe(false);
    expect(takesTyping({ tagName: 'TEXTAREA', disabled: true })).toBe(false);
    expect(takesTyping({ tagName: 'BUTTON' })).toBe(false);
  });
});

describe('fieldForTap', () => {
  /** Stands in for the tapped element: what closest() finds, by what it is asked for. */
  const tapped = (found: { field?: unknown; label?: unknown; control?: unknown }) =>
    ({
      closest: (selector: string) =>
        (selector.startsWith('input') ? found.field : selector === 'label' ? found.label : found.control) ?? null,
    }) as unknown as Element;
  const field = { tagName: 'INPUT' };

  it('is the field itself, or the field a tapped label belongs to', () => {
    expect(fieldForTap(tapped({ field }))).toBe(field);
    expect(fieldForTap(tapped({ label: { control: field, contains: () => false } }))).toBe(field);
  });

  it('leaves a button or link inside a label alone', () => {
    const button = {};
    const label = { control: field, contains: (el: unknown) => el === button };
    expect(fieldForTap(tapped({ label, control: button }))).toBeNull();
  });

  it('is nothing for a label with no field, or a tap elsewhere', () => {
    expect(fieldForTap(tapped({ label: { control: null, contains: () => false } }))).toBeNull();
    expect(fieldForTap(tapped({}))).toBeNull();
  });
});

describe('focusOffTop', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('has the field off the top while it takes focus, then back as it was', () => {
    const frames: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (run: () => void) => frames.push(run));
    const field = { style: { transform: 'scale(1)', transition: '' }, offsetHeight: 20 } as unknown as HTMLElement;
    const seen: unknown[] = [];
    focusOffTop(field, (options) => seen.push([field.style.transform, options]));
    expect(seen).toEqual([['translateY(-2000px)', { preventScroll: true }]]);
    frames.forEach((run) => run());
    expect(field.style).toEqual({ transform: 'scale(1)', transition: '' });
  });

  it('comes back when it takes focus twice in one frame', () => {
    const frames: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (run: () => void) => frames.push(run));
    const field = { style: { transform: '', transition: '' }, offsetHeight: 20 } as unknown as HTMLElement;
    focusOffTop(field, () => undefined);
    focusOffTop(field, () => undefined);
    frames.forEach((run) => run());
    expect(field.style).toEqual({ transform: '', transition: '' });
  });
});

describe('opening the assistant from the box', () => {
  const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');

  it('never slides the pages sideways while the keyboard comes up', () => {
    const frame = read('../components/shell/swipe/SwipeFrame.tsx');
    const onFocus = frame.slice(frame.indexOf('onFocus={'), frame.indexOf('replying={onUrgAns'));
    expect(onFocus).toMatch(/go\?\.\('urgans', \{ fade: true \}\)/);
  });

  it('the one keyboard module installs it for every field in the app', () => {
    expect(read('./keyboard-viewport.ts')).toMatch(/uninstallFocus = installFocusInPlace\(\)/);
  });
});
