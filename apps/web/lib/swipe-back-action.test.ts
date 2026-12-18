import { describe, expect, it } from 'vitest';
import { swipeBackAction } from './swipe-nav';

describe('swipeBackAction', () => {
  it('goes back in history when an earlier in-app page exists, so a push never leaves a ping-pong behind', () => {
    expect(swipeBackAction('/home', '/plug', '/home', 4)).toEqual({ kind: 'history' });
    expect(swipeBackAction('/artistes/1', '/plug', '/home', 4)).toEqual({ kind: 'history' });
  });
  it('replaces with the fallback on a deep link, a fresh tab or the same page', () => {
    const fallback = { kind: 'replace', href: '/home' };
    expect(swipeBackAction(null, '/plug', '/home', 1)).toEqual(fallback);
    expect(swipeBackAction('/plug', '/plug', '/home', 4)).toEqual(fallback);
    expect(swipeBackAction('https://elsewhere.test/', '/plug', '/home', 4)).toEqual(fallback);
    expect(swipeBackAction('/home', '/plug', '/home', 1)).toEqual(fallback);
  });
});
