import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(join(__dirname, '..', path), 'utf8');

describe('PostHog capture wiring', () => {
  it('turns off the SDK page views, which PostHogPageView already sends', () => {
    // `capture_pageviews` is not an option, and the cast on init hides the
    // typo: every page view was counted twice until 2026-12-26.
    const source = read('analytics/client.ts');
    expect(source).toMatch(/\bcapture_pageview: false/);
    expect(source).not.toMatch(/\bcapture_pageviews:/);
  });

  it.each(['bachs-server.ts', 'bachs-trial-server.ts'])('%s keeps payment events alive after the reply', (path) => {
    const source = read(path);
    expect(source).toContain('trackSelfServe(');
    // A bare `void` promise can be frozen with the function once it replies.
    expect(source).not.toMatch(/void trackSelfServe\(/);
  });
});
