import { describe, expect, it } from 'vitest';
import { decideAndroidBack } from '@urganize/native-bridge';

const base = 'https://urganize.co';

describe('decideAndroidBack with history', () => {
  it('a page below a tab goes back one level when history exists', () => {
    for (const path of [
      '/home?release=abc',
      '/home?release=abc&scene=brief',
      '/artistes/42',
      '/artistes/42/records/7',
      '/relationships/9',
      '/plug',
      '/funds',
      '/signup',
    ]) {
      expect(decideAndroidBack(base + path, true)).toBe('go-back');
    }
  });
  it('with no history it still goes Home, as before', () => {
    expect(decideAndroidBack(`${base}/artistes/42`, false)).toBe('go-home');
    expect(decideAndroidBack(`${base}/artistes/42`)).toBe('go-home');
    // A rollout shares Home's path but is not Home: Back never leaves the app from it.
    expect(decideAndroidBack(`${base}/home?release=abc`, false)).toBe('go-home');
  });
  it('tab roots and the paywall flow keep going Home, so Back never reveals the app behind the wall', () => {
    for (const path of ['/chappi', '/team', '/locked', '/locked/urgans', '/start-trial', '/payment/callback', '/login']) {
      expect(decideAndroidBack(base + path, true)).toBe('go-home');
    }
  });
  it('Home exits and the settings pop-up closes first, whatever history says', () => {
    expect(decideAndroidBack(`${base}/home`, true)).toBe('exit');
    expect(decideAndroidBack(`${base}/home/`, false)).toBe('exit');
    // Home's old address still shows the list, so Back leaves from there too.
    expect(decideAndroidBack(`${base}/artistes`, true)).toBe('exit');
    expect(decideAndroidBack(`${base}/artistes/1?settings=menu`, true)).toBe('go-back');
    expect(decideAndroidBack(`${base}/home?settings=menu`, true)).toBe('go-back');
  });
});
