import { describe, expect, it } from 'vitest';
import { errorBackHref } from './error-back-link';
import { HOME_PATH } from './home-path';

describe('errorBackHref', () => {
  it('sends a crash anywhere else to Home', () => {
    expect(errorBackHref('/chappi')).toBe('/home');
    expect(errorBackHref('/settings')).toBe('/home');
    expect(errorBackHref(null)).toBe('/home');
    expect(errorBackHref(undefined)).toBe('/home');
  });

  it('sends a crashed rollout to Home, the artist list', () => {
    expect(errorBackHref('/home', '?release=abc')).toBe('/home');
    expect(errorBackHref('/home', 'release=abc&scene=pitch')).toBe('/home');
  });

  it('sends a crash on Home itself to Team, never back into Home', () => {
    expect(errorBackHref(HOME_PATH)).toBe('/team');
    expect(errorBackHref('/home/')).toBe('/team');
    expect(errorBackHref('/home', '')).toBe('/team');
    expect(errorBackHref('/home', '?settings=team')).toBe('/team');
  });
});
