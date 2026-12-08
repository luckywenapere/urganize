import { describe, expect, it } from 'vitest';
import { dockShowsDisclaimer, ROLLOUT_BOX_PLACEHOLDER, type DockVariant } from './dock-caption';

describe('dockShowsDisclaimer', () => {
  it('leaves the line out only where the box floats over a list', () => {
    const all: DockVariant[] = ['home', 'swipe', 'page'];
    expect(all.filter(dockShowsDisclaimer)).toEqual(['home', 'swipe']);
  });
});

describe('ROLLOUT_BOX_PLACEHOLDER', () => {
  it('names Chappi, never AI', () => {
    expect(ROLLOUT_BOX_PLACEHOLDER).toContain('Chappi');
    expect(ROLLOUT_BOX_PLACEHOLDER).not.toMatch(/\bAI\b/);
  });
});
